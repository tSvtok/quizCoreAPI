import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ClassesService } from '../classes/classes.service';
import { AttemptStatus } from '../common/enums/attempt-status.enum';
import { QuestionType } from '../common/enums/question-type.enum';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { GradingService } from '../grading/grading.service';
import { QuizzesService } from '../quizzes/quizzes.service';
import { QuestionDocument } from '../quizzes/schemas/question.schema';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';
import { Attempt, AttemptDocument } from './schemas/attempt.schema';

/**
 * Business rules for attempts.
 *
 * - A learner must be a member of the class of the quiz.
 * - The quiz must be published (not draft, not closed).
 * - All questions must be answered, with no extra question.
 * - One single immutable submission per learner and per quiz.
 * - QCM answers are auto-graded at submission; EXPLAIN answers wait for
 *   the formateur. The attempt is final only when every answer is graded.
 */
@Injectable()
export class AttemptsService {
  constructor(
    @InjectModel(Attempt.name) private attemptModel: Model<Attempt>,
    private quizzesService: QuizzesService,
    private classesService: ClassesService,
    private gradingService: GradingService,
  ) {}

  /**
   * Submit the single attempt of a learner for a quiz.
   * @throws ConflictException when the quiz is not open or the learner
   *         already submitted an attempt for this quiz.
   * @throws ForbiddenException when the learner is not a member of the class.
   * @throws BadRequestException when answers are missing, duplicated or invalid.
   */
  async submit(
    quizId: string,
    user: AuthUser,
    dto: SubmitAttemptDto,
  ): Promise<AttemptDocument> {
    const quiz = await this.quizzesService.findOpenForSubmission(quizId);
    const classe = await this.classesService.findForMemberOrFail(
      quiz.classe.toString(),
      user,
    );

    const questions = await this.quizzesService.findQuestions(quiz.id);
    if (questions.length === 0) {
      throw new ConflictException('This quiz has no question');
    }

    // Index the answers by question id and reject duplicates.
    const answerByQuestion = new Map<string, SubmitAttemptDto['reponses'][number]>();
    for (const answer of dto.reponses) {
      if (answerByQuestion.has(answer.question)) {
        throw new BadRequestException('Duplicate answer for a question');
      }
      answerByQuestion.set(answer.question, answer);
    }

    const knownIds = new Set(questions.map((q) => q.id));
    for (const questionId of answerByQuestion.keys()) {
      if (!knownIds.has(questionId)) {
        throw new BadRequestException('Answer refers to an unknown question');
      }
    }
    if (answerByQuestion.size !== questions.length) {
      throw new BadRequestException('All questions must be answered');
    }

    // Build the graded answers in quiz order.
    const reponses = questions.map((question) => {
      const submitted = answerByQuestion.get(question.id)!;
      if (question.type === QuestionType.QCM) {
        return this.buildQcmAnswer(question, submitted);
      }
      return this.buildExplainAnswer(question, submitted);
    });

    const final = this.gradingService.computeFinal(reponses);

    try {
      return await this.attemptModel.create({
        quiz: quiz._id,
        classe: classe._id,
        apprenant: new Types.ObjectId(user.id),
        reponses,
        statut: final.statut,
        scoreTotal: final.scoreTotal,
        scoreMax: final.scoreMax,
        pourcentage: final.pourcentage,
      });
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException(
          'You already submitted an attempt for this quiz',
        );
      }
      throw error;
    }
  }

  /**
   * List the finalized results of the connected learner.
   * Pending attempts are not part of this list.
   */
  findMine(user: AuthUser): Promise<AttemptDocument[]> {
    return this.attemptModel
      .find({ apprenant: user.id, statut: AttemptStatus.CORRIGEE })
      .populate('quiz', 'titre description')
      .populate('classe', 'nom')
      .sort({ createdAt: -1 })
      .exec();
  }

  /**
   * Get one finalized result of the connected learner.
   * Other learners' attempts are never returned.
   * @throws NotFoundException when the attempt does not exist or is not his.
   * @throws ForbiddenException when the attempt is not finalized yet.
   */
  async findOneMine(id: string, user: AuthUser): Promise<AttemptDocument> {
    const attempt = await this.attemptModel
      .findOne({ _id: id, apprenant: user.id })
      .populate('quiz', 'titre description')
      .populate('classe', 'nom')
      .exec();
    if (!attempt) throw new NotFoundException('Attempt not found');
    if (attempt.statut !== AttemptStatus.CORRIGEE) {
      throw new ForbiddenException('Result is not final yet');
    }
    return attempt;
  }

  /**
   * Validate and build a QCM answer. Auto-grading is done here through
   * GradingService (exact set of selected propositions, no partial score).
   */
  private buildQcmAnswer(
    question: QuestionDocument,
    submitted: SubmitAttemptDto['reponses'][number],
  ) {
    const selected = submitted.propositionsChoisies ?? [];
    if (selected.length === 0) {
      throw new BadRequestException(
        `A proposition must be selected for question ${question.id}`,
      );
    }

    const unique = new Set(selected.map(String));
    if (unique.size !== selected.length) {
      throw new BadRequestException('Duplicate selected proposition');
    }
    if (!question.choixMultiple && selected.length !== 1) {
      throw new BadRequestException(
        `Only one proposition can be selected for question ${question.id}`,
      );
    }

    const validIds = new Set(
      (question.propositions ?? []).map((p) =>
        String((p as unknown as { _id: unknown })._id),
      ),
    );
    for (const id of selected) {
      if (!validIds.has(id)) {
        throw new BadRequestException(
          `Proposition ${id} does not belong to question ${question.id}`,
        );
      }
    }

    return {
      question: question._id,
      type: QuestionType.QCM,
      pointsMax: question.points,
      propositionsChoisies: selected.map((id) => new Types.ObjectId(id)),
      reponseTexte: undefined,
      pointsObtenus: this.gradingService.gradeQcm(question, selected),
      commentaire: undefined,
      gradedAt: null,
    };
  }

  /**
   * Validate and build an EXPLAIN answer. It stays pending (pointsObtenus
   * = null) until the formateur grades it.
   */
  private buildExplainAnswer(
    question: QuestionDocument,
    submitted: SubmitAttemptDto['reponses'][number],
  ) {
    const texte = submitted.reponseTexte?.trim();
    if (!texte) {
      throw new BadRequestException(
        `A text answer is required for question ${question.id}`,
      );
    }
    if ((submitted.propositionsChoisies ?? []).length > 0) {
      throw new BadRequestException(
        `Question ${question.id} is a free-text question`,
      );
    }
    return {
      question: question._id,
      type: QuestionType.EXPLAIN,
      pointsMax: question.points,
      propositionsChoisies: [],
      reponseTexte: texte,
      pointsObtenus: null,
      commentaire: undefined,
      gradedAt: null,
    };
  }
}
