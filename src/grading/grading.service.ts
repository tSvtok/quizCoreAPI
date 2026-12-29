import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Attempt, AttemptDocument } from '../attempts/schemas/attempt.schema';
import { ClassesService } from '../classes/classes.service';
import { AttemptStatus } from '../common/enums/attempt-status.enum';
import { QuestionType } from '../common/enums/question-type.enum';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { QuestionDocument } from '../quizzes/schemas/question.schema';
import { GradeAnswerDto } from './dto/grade-answer.dto';
import { ListAttemptsQueryDto } from './dto/list-attempts-query.dto';

/**
 * Grading rules of QuizCore.
 *
 * - QCM: automatic and deterministic. Points are given only when the set
 *   of selected propositions is exactly the set of correct propositions.
 *   There is no partial score.
 * - EXPLAIN: manual grading by the formateur, from 0 to the maximum of
 *   the question, with an optional comment.
 * - The final total and percentage are computed only when every answer
 *   has a grade.
 */
@Injectable()
export class GradingService {
  constructor(
    @InjectModel(Attempt.name) private attemptModel: Model<Attempt>,
    private classesService: ClassesService,
  ) {}

  /**
   * Grade a QCM answer. Returns the question points if and only if the
   * selected set equals the correct set, otherwise 0.
   *
   * @param question question with its points and its propositions
   * @param selectedIds ids of the propositions selected by the learner
   */
  gradeQcm(
    question: Pick<QuestionDocument, 'points' | 'propositions'>,
    selectedIds: string[],
  ): number {
    const correct = new Set(
      (question.propositions ?? [])
        .filter((p) => p.estCorrecte)
        .map((p) => String((p as unknown as { _id: unknown })._id)),
    );
    const selected = new Set(selectedIds.map(String));
    if (correct.size === 0 || correct.size !== selected.size) return 0;
    for (const id of correct) {
      if (!selected.has(id)) return 0;
    }
    return question.points;
  }

  /**
   * Compute the final score of an attempt.
   * Total and percentage are null while at least one answer is not graded.
   *
   * @param answers answers with their obtained points (null = pending)
   * @returns status, total, maximum and percentage of the attempt
   */
  computeFinal(
    answers: { pointsObtenus: number | null; pointsMax: number }[],
  ): {
    statut: AttemptStatus;
    scoreTotal: number | null;
    scoreMax: number;
    pourcentage: number | null;
  } {
    const scoreMax = answers.reduce((sum, a) => sum + a.pointsMax, 0);
    const allGraded = answers.every((a) => typeof a.pointsObtenus === 'number');
    if (!allGraded) {
      return {
        statut: AttemptStatus.EN_ATTENTE_CORRECTION,
        scoreTotal: null,
        scoreMax,
        pourcentage: null,
      };
    }
    const scoreTotal = answers.reduce(
      (sum, a) => sum + (a.pointsObtenus as number),
      0,
    );
    const pourcentage =
      scoreMax > 0
        ? Math.round((scoreTotal / scoreMax) * 100 * 100) / 100
        : 0;
    return {
      statut: AttemptStatus.CORRIGEE,
      scoreTotal,
      scoreMax,
      pourcentage,
    };
  }

  /**
   * Grade one EXPLAIN answer of an attempt.
   *
   * Only the formateur who owns the class of the quiz can grade.
   * When every answer is graded, the attempt becomes CORRIGEE and gets
   * its final total and percentage.
   *
   * @throws NotFoundException when the attempt or the answer does not exist
   * @throws ForbiddenException when the attempt is not in a class of the caller
   * @throws BadRequestException when the answer is a QCM or when points are
   *         missing or outside the barème
   */
  async gradeAnswer(
    attemptId: string,
    answerId: string,
    user: AuthUser,
    dto: GradeAnswerDto,
  ): Promise<AttemptDocument> {
    const attempt = await this.attemptModel.findById(attemptId).exec();
    if (!attempt) throw new NotFoundException('Attempt not found');

    // Ownership: the class of the attempt must belong to the formateur.
    await this.classesService.findOwnedOrFail(
      attempt.classe.toString(),
      user,
    );

    const answer = attempt.reponses.find(
      (r) =>
        (r as unknown as { _id: { toString(): string } })._id.toString() ===
        answerId,
    );
    if (!answer) throw new NotFoundException('Answer not found');

    if (answer.type !== QuestionType.EXPLAIN) {
      throw new BadRequestException('QCM answers are graded automatically');
    }
    if (typeof dto.points !== 'number') {
      throw new BadRequestException('Points are required');
    }
    if (dto.points < 0 || dto.points > answer.pointsMax) {
      throw new BadRequestException(
        `Points must be between 0 and ${answer.pointsMax}`,
      );
    }

    answer.pointsObtenus = dto.points;
    answer.commentaire = dto.commentaire?.trim() || undefined;
    answer.gradedAt = new Date();

    const final = this.computeFinal(attempt.reponses);
    attempt.statut = final.statut;
    attempt.scoreTotal = final.scoreTotal;
    attempt.scoreMax = final.scoreMax;
    attempt.pourcentage = final.pourcentage;

    return attempt.save();
  }

  /**
   * List the attempts of the classes owned by a formateur.
   * Optional filters: quizId and classeId.
   *
   * @throws ForbiddenException when the filter class is not owned by the formateur
   */
  async findAttemptsForFormateur(
    user: AuthUser,
    query: ListAttemptsQueryDto,
  ): Promise<AttemptDocument[]> {
    let ownedIds = (await this.classesService.findAllFor(user)).map((c) =>
      c._id.toString(),
    );

    if (query.classeId) {
      await this.classesService.findOwnedOrFail(query.classeId, user);
      ownedIds = ownedIds.filter((id) => id === query.classeId);
    }

    const filter: Record<string, unknown> = {
      classe: { $in: ownedIds.map((id) => new Types.ObjectId(id)) },
    };
    if (query.quizId) filter.quiz = new Types.ObjectId(query.quizId);

    return this.attemptModel
      .find(filter)
      .populate('apprenant', 'nom email')
      .populate('quiz', 'titre statut')
      .populate('classe', 'nom')
      .sort({ createdAt: -1 })
      .exec();
  }

  /**
   * Get one attempt for the formateur who owns its class.
   * Questions are populated so the formateur can read the statements,
   * the answers and the correction guides.
   *
   * @throws NotFoundException when the attempt does not exist
   * @throws ForbiddenException when the attempt is not in a class of the caller
   */
  async findAttemptForFormateur(
    id: string,
    user: AuthUser,
  ): Promise<AttemptDocument> {
    const attempt = await this.attemptModel.findById(id).exec();
    if (!attempt) throw new NotFoundException('Attempt not found');

    try {
      await this.classesService.findOwnedOrFail(
        attempt.classe.toString(),
        user,
      );
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw new ForbiddenException('You do not have access to this attempt');
      }
      throw error;
    }

    await attempt.populate([
      { path: 'apprenant', select: 'nom email' },
      { path: 'quiz', select: 'titre statut' },
      { path: 'classe', select: 'nom' },
      {
        path: 'reponses.question',
        select: 'enonce type points propositions consignesCorrection',
      },
    ]);
    return attempt;
  }
}
