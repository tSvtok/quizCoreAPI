import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { AttemptStatus } from '../../common/enums/attempt-status.enum';
import { QuestionType } from '../../common/enums/question-type.enum';

/** Mongoose document type for an attempt. */
export type AttemptDocument = HydratedDocument<Attempt>;

/**
 * One answer inside an attempt.
 *
 * QCM answers are graded at submission: pointsObtenus is a number right
 * away. EXPLAIN answers stay pending (pointsObtenus = null) until the
 * formateur grades them.
 */
@Schema({ _id: true })
export class AttemptAnswer {
  /** Question answered. */
  @Prop({ type: Types.ObjectId, ref: 'Question', required: true })
  question: Types.ObjectId;

  /** Copy of the question type, fixed at submission. */
  @Prop({ required: true, enum: QuestionType })
  type: QuestionType;

  /** Maximum points of the question, copied at submission. */
  @Prop({ required: true })
  pointsMax: number;

  /** Selected proposition ids for a QCM question. */
  @Prop({ type: [{ type: Types.ObjectId }], default: [] })
  propositionsChoisies: Types.ObjectId[];

  /** Free text answer for an EXPLAIN question. */
  @Prop({ type: String, trim: true })
  reponseTexte?: string;

  /** Points given. null means the answer is waiting for manual grading. */
  @Prop({ type: Number, default: null })
  pointsObtenus: number | null;

  /** Optional comment from the formateur on an EXPLAIN answer. */
  @Prop({ type: String, trim: true })
  commentaire?: string;

  /** Date of the manual grading, if any. */
  @Prop({ type: Date, default: null })
  gradedAt?: Date | null;
}

export const AttemptAnswerSchema =
  SchemaFactory.createForClass(AttemptAnswer);

/**
 * Attempt entity: the single submission of a learner for a quiz.
 *
 * A learner can submit only once per quiz. The attempt is immutable once
 * submitted, except for the manual grades of EXPLAIN answers.
 */
@Schema({ timestamps: true })
export class Attempt {
  /** Quiz attempted. */
  @Prop({ type: Types.ObjectId, ref: 'Quiz', required: true, index: true })
  quiz: Types.ObjectId;

  /** Class of the quiz, copied to list attempts per class. */
  @Prop({ type: Types.ObjectId, ref: 'Classe', required: true, index: true })
  classe: Types.ObjectId;

  /** Learner who submitted the attempt. */
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  apprenant: Types.ObjectId;

  /** Answers in quiz order. */
  @Prop({ type: [AttemptAnswerSchema], required: true })
  reponses: AttemptAnswer[];

  /** EN_ATTENTE_CORRECTION until every EXPLAIN answer is graded. */
  @Prop({
    required: true,
    enum: AttemptStatus,
    default: AttemptStatus.EN_ATTENTE_CORRECTION,
  })
  statut: AttemptStatus;

  /** Sum of obtained points, null while the attempt is not fully graded. */
  @Prop({ type: Number, default: null })
  scoreTotal: number | null;

  /** Maximum score of the quiz, copied at submission. */
  @Prop({ required: true })
  scoreMax: number;

  /** Final percentage (0-100), null while the attempt is not graded. */
  @Prop({ type: Number, default: null })
  pourcentage: number | null;
}

export const AttemptSchema = SchemaFactory.createForClass(Attempt);

// One single submission per learner and per quiz.
AttemptSchema.index({ quiz: 1, apprenant: 1 }, { unique: true });
