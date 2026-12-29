import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { QuestionType } from '../../common/enums/question-type.enum';

/** Mongoose document type for a question. */
export type QuestionDocument = HydratedDocument<Question>;

/** A proposition of a QCM question. */
@Schema({ _id: true })
export class Proposition {
  /** Text shown to the learner. */
  @Prop({ required: true, trim: true })
  texte: string;

  /** True when this proposition is part of the correct answer. */
  @Prop({ required: true, default: false })
  estCorrecte: boolean;
}

export const PropositionSchema = SchemaFactory.createForClass(Proposition);

/**
 * Question entity.
 *
 * A question belongs to one quiz. QCM questions hold at least two distinct
 * propositions and at least one correct proposition. EXPLAIN questions hold
 * an optional correction guide used only by the formateur.
 */
@Schema({ timestamps: true })
export class Question {
  /** Quiz the question belongs to. */
  @Prop({ type: Types.ObjectId, ref: 'Quiz', required: true, index: true })
  quiz: Types.ObjectId;

  /** Statement of the question. */
  @Prop({ required: true, trim: true })
  enonce: string;

  /** Question type: QCM (auto graded) or EXPLAIN (manual grading). */
  @Prop({ required: true, enum: QuestionType })
  type: QuestionType;

  /** Maximum score for the question. Always strictly positive. */
  @Prop({ required: true, min: 0.01 })
  points: number;

  /** Propositions for a QCM question. Empty for EXPLAIN. */
  @Prop({ type: [PropositionSchema], default: [] })
  propositions: Proposition[];

  /** True for a multiple-answer QCM, false for a single-answer QCM. */
  @Prop({ default: false })
  choixMultiple: boolean;

  /** Optional correction guide for an EXPLAIN question. */
  @Prop({ type: String, trim: true })
  consignesCorrection?: string;

  /** Display order inside the quiz. */
  @Prop({ default: 0 })
  ordre: number;
}

export const QuestionSchema = SchemaFactory.createForClass(Question);

QuestionSchema.index({ quiz: 1, ordre: 1 });
