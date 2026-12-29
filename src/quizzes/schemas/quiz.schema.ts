import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { QuizStatus } from '../../common/enums/quiz-status.enum';

/** Mongoose document type for a quiz. */
export type QuizDocument = HydratedDocument<Quiz>;

/**
 * Quiz entity.
 *
 * A quiz belongs to one class and one formateur (the class owner).
 * It starts as a draft (BROUILLON), can be published once it has at least
 * one valid question, and can then be closed (CLOTURE).
 */
@Schema({ timestamps: true })
export class Quiz {
  /** Quiz title. */
  @Prop({ required: true, trim: true })
  titre: string;

  /** Optional quiz description. */
  @Prop({ type: String, trim: true })
  description?: string;

  /** Lifecycle status: BROUILLON, PUBLIE or CLOTURE. */
  @Prop({ required: true, enum: QuizStatus, default: QuizStatus.BROUILLON })
  statut: QuizStatus;

  /** Class the quiz belongs to. */
  @Prop({ type: Types.ObjectId, ref: 'Classe', required: true, index: true })
  classe: Types.ObjectId;

  /** Formateur that owns the quiz. Always equal to the class owner. */
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  formateur: Types.ObjectId;

  /** Date of publication, set when the quiz leaves BROUILLON. */
  @Prop({ type: Date, default: null })
  publishedAt?: Date | null;
}

export const QuizSchema = SchemaFactory.createForClass(Quiz);
