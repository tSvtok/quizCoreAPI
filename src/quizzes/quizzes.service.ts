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
import { QuestionType } from '../common/enums/question-type.enum';
import { QuizStatus } from '../common/enums/quiz-status.enum';
import { Role } from '../common/enums/role.enum';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';
import { Question, QuestionDocument } from './schemas/question.schema';
import { Quiz, QuizDocument } from './schemas/quiz.schema';

/**
 * Business rules for quizzes.
 *
 * A quiz belongs to the class of its formateur. It is created as a draft,
 * can only be edited as a draft, needs at least one question to be
 * published, and accepts no new submission once closed.
 */
@Injectable()
export class QuizzesService {
  constructor(
    @InjectModel(Quiz.name) private quizModel: Model<Quiz>,
    @InjectModel(Question.name) private questionModel: Model<Question>,
    private classesService: ClassesService,
  ) {}

  /**
   * Create a draft quiz for a class owned by the formateur.
   * @throws ForbiddenException when the formateur does not own the class.
   */
  create(user: AuthUser, dto: CreateQuizDto): Promise<QuizDocument> {
    // findOwnedOrFail also checks the class exists (404).
    return this.classesService
      .findOwnedOrFail(dto.classe, user)
      .then((classe) =>
        this.quizModel.create({
          titre: dto.titre,
          description: dto.description,
          classe: classe._id,
          formateur: new Types.ObjectId(user.id),
          statut: QuizStatus.BROUILLON,
        }),
      );
  }

  /**
   * List quizzes visible to the caller.
   * A formateur sees all his quizzes. A learner sees the published and
   * closed quizzes of the classes he belongs to.
   */
  async findAllFor(user: AuthUser): Promise<QuizDocument[]> {
    if (user.role === Role.FORMATEUR) {
      return this.quizModel
        .find({ formateur: user.id })
        .sort({ createdAt: -1 })
        .exec();
    }

    const classes = await this.classesService.findAllFor(user);
    return this.quizModel
      .find({
        classe: { $in: classes.map((c) => c._id) },
        statut: { $in: [QuizStatus.PUBLIE, QuizStatus.CLOTURE] },
      })
      .sort({ createdAt: -1 })
      .exec();
  }

  /**
   * Get one quiz with its questions.
   *
   * The owner formateur gets the full content, including correct answers
   * and correction guides. A member learner gets a sanitized version: no
   * correct answer and no correction guide. Drafts are hidden from learners.
   *
   * @throws NotFoundException when the quiz does not exist.
   * @throws ForbiddenException when the caller has no access to the quiz.
   */
  async findOneFor(id: string, user: AuthUser) {
    const quiz = await this.findByIdOrFail(id);

    if (user.role === Role.FORMATEUR) {
      if (quiz.formateur.toString() !== user.id) {
        throw new ForbiddenException('You do not have access to this quiz');
      }
      const questions = await this.findQuestions(quiz.id);
      return { quiz, questions };
    }

    // Learner: must be a member of the class and the quiz must be published.
    await this.classesService.findForMemberOrFail(quiz.classe.toString(), user);
    if (quiz.statut === QuizStatus.BROUILLON) {
      throw new NotFoundException('Quiz not found');
    }
    const questions = (await this.findQuestions(quiz.id)).map((q) =>
      this.sanitizeQuestion(q),
    );
    return { quiz, questions };
  }

  /**
   * Edit a draft quiz (title and description only).
   * @throws ConflictException when the quiz is published or closed.
   */
  async update(
    id: string,
    user: AuthUser,
    dto: UpdateQuizDto,
  ): Promise<QuizDocument> {
    const quiz = await this.findDraftOrFail(id, user);
    Object.assign(quiz, dto);
    return quiz.save();
  }

  /**
   * Publish a draft quiz. The content is frozen after publication.
   * @throws BadRequestException when the quiz has no question.
   * @throws ConflictException when the quiz is not a draft.
   */
  async publish(id: string, user: AuthUser): Promise<QuizDocument> {
    const quiz = await this.findOwnedOrFail(id, user);
    if (quiz.statut !== QuizStatus.BROUILLON) {
      throw new ConflictException('Only a draft quiz can be published');
    }
    const count = await this.questionModel.countDocuments({ quiz: quiz._id });
    if (count === 0) {
      throw new BadRequestException(
        'A quiz needs at least one question before publication',
      );
    }
    quiz.statut = QuizStatus.PUBLIE;
    quiz.publishedAt = new Date();
    return quiz.save();
  }

  /**
   * Close a published quiz. No new submission is accepted afterwards.
   * @throws ConflictException when the quiz is not published.
   */
  async close(id: string, user: AuthUser): Promise<QuizDocument> {
    const quiz = await this.findOwnedOrFail(id, user);
    if (quiz.statut !== QuizStatus.PUBLIE) {
      throw new ConflictException('Only a published quiz can be closed');
    }
    quiz.statut = QuizStatus.CLOTURE;
    return quiz.save();
  }

  /**
   * Find a quiz by id or throw 404.
   */
  async findByIdOrFail(id: string): Promise<QuizDocument> {
    const quiz = await this.quizModel.findById(id).exec();
    if (!quiz) throw new NotFoundException('Quiz not found');
    return quiz;
  }

  /**
   * Find a published quiz that accepts submissions.
   * @throws ConflictException when the quiz is a draft or is closed.
   */
  async findOpenForSubmission(id: string): Promise<QuizDocument> {
    const quiz = await this.findByIdOrFail(id);
    if (quiz.statut !== QuizStatus.PUBLIE) {
      throw new ConflictException('Quiz is not open for submissions');
    }
    return quiz;
  }

  /**
   * Find a quiz owned by the formateur or throw 403/404.
   */
  async findOwnedOrFail(id: string, user: AuthUser): Promise<QuizDocument> {
    const quiz = await this.findByIdOrFail(id);
    if (quiz.formateur.toString() !== user.id) {
      throw new ForbiddenException('Only the quiz owner can do this');
    }
    return quiz;
  }

  /**
   * Find a draft quiz owned by the formateur.
   * Content of a published or closed quiz cannot be changed.
   */
  async findDraftOrFail(id: string, user: AuthUser): Promise<QuizDocument> {
    const quiz = await this.findOwnedOrFail(id, user);
    if (quiz.statut !== QuizStatus.BROUILLON) {
      throw new ConflictException('Only a draft quiz can be modified');
    }
    return quiz;
  }

  /** Load the questions of a quiz in display order. */
  findQuestions(quizId: string): Promise<QuestionDocument[]> {
    return this.questionModel
      .find({ quiz: quizId })
      .sort({ ordre: 1, createdAt: 1 })
      .exec();
  }

  /**
   * Remove correct answers and correction guide from a question
   * before sending it to a learner.
   */
  private sanitizeQuestion(question: QuestionDocument) {
    const raw = question.toObject() as unknown as Record<string, unknown>;
    const type = raw.type as QuestionType;
    const propositions = (raw.propositions ?? []) as {
      _id: unknown;
      texte: string;
    }[];
    return {
      _id: raw._id,
      quiz: raw.quiz,
      enonce: raw.enonce,
      type,
      points: raw.points,
      choixMultiple: raw.choixMultiple,
      ordre: raw.ordre,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      propositions:
        type === QuestionType.QCM
          ? propositions.map((p) => ({ _id: p._id, texte: p.texte }))
          : [],
    };
  }
}
