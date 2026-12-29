import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { QuestionType } from '../common/enums/question-type.enum';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { PropositionDto } from '../quizzes/dto/proposition.dto';
import { QuizzesService } from '../quizzes/quizzes.service';
import { Question, QuestionDocument } from '../quizzes/schemas/question.schema';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';

/** Plain shape used to validate the business rules of a question. */
interface QuestionShape {
  type: QuestionType;
  points: number;
  propositions: PropositionDto[];
  choixMultiple: boolean;
  consignesCorrection?: string;
}

/**
 * Business rules for questions of a quiz.
 *
 * A question can only be added, edited or removed while its quiz is a
 * draft. QCM questions need at least two distinct propositions and at
 * least one correct proposition. A single-answer QCM needs exactly one
 * correct proposition. Points must be strictly positive.
 */
@Injectable()
export class QuestionsService {
  constructor(
    @InjectModel(Question.name) private questionModel: Model<Question>,
    private quizzesService: QuizzesService,
  ) {}

  /**
   * Add a question to a draft quiz owned by the formateur.
   * @throws BadRequestException when the question breaks a domain rule.
   */
  async create(
    quizId: string,
    user: AuthUser,
    dto: CreateQuestionDto,
  ): Promise<QuestionDocument> {
    const quiz = await this.quizzesService.findDraftOrFail(quizId, user);
    const shape = this.normalize({
      type: dto.type,
      points: dto.points,
      propositions: dto.propositions ?? [],
      choixMultiple: dto.choixMultiple ?? false,
      consignesCorrection: dto.consignesCorrection,
    });
    const ordre = await this.questionModel.countDocuments({ quiz: quiz._id });

    return this.questionModel.create({
      quiz: quiz._id,
      enonce: dto.enonce,
      ordre,
      ...shape,
    });
  }

  /**
   * List all questions of a quiz owned by the formateur (with answers).
   */
  async findAllForQuiz(
    quizId: string,
    user: AuthUser,
  ): Promise<QuestionDocument[]> {
    const quiz = await this.quizzesService.findOwnedOrFail(quizId, user);
    return this.quizzesService.findQuestions(quiz.id);
  }

  /**
   * Edit a question of a draft quiz.
   * The merged question is validated again so type changes stay consistent.
   */
  async update(
    quizId: string,
    questionId: string,
    user: AuthUser,
    dto: UpdateQuestionDto,
  ): Promise<QuestionDocument> {
    const quiz = await this.quizzesService.findDraftOrFail(quizId, user);
    const question = await this.findInQuizOrFail(questionId, quiz.id);

    const existing = question.toObject();
    const merged = this.normalize({
      type: dto.type ?? existing.type,
      points: dto.points ?? existing.points,
      propositions:
        dto.propositions ??
        (existing.propositions ?? []).map((p) => ({
          texte: p.texte,
          estCorrecte: p.estCorrecte,
        })),
      choixMultiple: dto.choixMultiple ?? existing.choixMultiple ?? false,
      consignesCorrection:
        dto.consignesCorrection ?? existing.consignesCorrection,
    });

    question.set({
      enonce: dto.enonce ?? question.enonce,
      type: merged.type,
      points: merged.points,
      propositions: merged.propositions,
      choixMultiple: merged.choixMultiple,
      consignesCorrection: merged.consignesCorrection,
    });
    return question.save();
  }

  /**
   * Remove a question from a draft quiz.
   * @throws NotFoundException when the question is not in this quiz.
   */
  async remove(
    quizId: string,
    questionId: string,
    user: AuthUser,
  ): Promise<{ deleted: true }> {
    const quiz = await this.quizzesService.findDraftOrFail(quizId, user);
    const result = await this.questionModel
      .deleteOne({ _id: questionId, quiz: quiz._id })
      .exec();
    if (result.deletedCount === 0) {
      throw new NotFoundException('Question not found');
    }
    return { deleted: true };
  }

  /** Find a question or throw 404. */
  private async findInQuizOrFail(
    questionId: string,
    quizId: string,
  ): Promise<QuestionDocument> {
    const question = await this.questionModel
      .findOne({ _id: questionId, quiz: quizId })
      .exec();
    if (!question) throw new NotFoundException('Question not found');
    return question;
  }

  /**
   * Apply the question rules and return a clean shape ready to store.
   *
   * Rules:
   * - points > 0
   * - QCM: at least 2 propositions, distinct (case-insensitive)
   * - QCM: at least 1 correct proposition
   * - QCM single answer (choixMultiple = false): exactly 1 correct proposition
   * - EXPLAIN: no propositions, no choixMultiple, optional correction guide
   */
  private normalize(input: QuestionShape): QuestionShape {
    if (typeof input.points !== 'number' || !(input.points > 0)) {
      throw new BadRequestException('Points must be strictly greater than 0');
    }

    if (input.type === QuestionType.EXPLAIN) {
      return {
        type: QuestionType.EXPLAIN,
        points: input.points,
        propositions: [],
        choixMultiple: false,
        consignesCorrection: input.consignesCorrection?.trim() || undefined,
      };
    }

    const propositions = (input.propositions ?? []).map((p) => ({
      texte: p.texte.trim(),
      estCorrecte: p.estCorrecte,
    }));

    if (propositions.length < 2) {
      throw new BadRequestException(
        'A QCM needs at least two propositions',
      );
    }

    const texts = propositions.map((p) => p.texte.toLowerCase());
    if (new Set(texts).size !== texts.length) {
      throw new BadRequestException('QCM propositions must be distinct');
    }

    const correct = propositions.filter((p) => p.estCorrecte).length;
    if (correct === 0) {
      throw new BadRequestException(
        'A QCM needs at least one correct proposition',
      );
    }
    if (!input.choixMultiple && correct !== 1) {
      throw new BadRequestException(
        'A single-answer QCM needs exactly one correct proposition',
      );
    }

    return {
      type: QuestionType.QCM,
      points: input.points,
      propositions,
      choixMultiple: input.choixMultiple,
      consignesCorrection: undefined,
    };
  }
}
