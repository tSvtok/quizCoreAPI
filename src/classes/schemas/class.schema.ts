import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ClasseDocument = HydratedDocument<Classe>;

@Schema({ timestamps: true })
export class Classe {
  @Prop({ required: true, trim: true })
  nom: string;

  @Prop({ type: String, trim: true })
  description?: string;

  @Prop({ required: true, unique: true })
  code: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  formateur: Types.ObjectId;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'User' }], default: [] })
  apprenants: Types.ObjectId[];
}

export const ClasseSchema = SchemaFactory.createForClass(Classe);