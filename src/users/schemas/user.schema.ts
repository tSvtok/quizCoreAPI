import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Role } from '../../common/enums/role.enum';

/** Mongoose document type for a user. */
export type UserDocument = HydratedDocument<User>;

/**
 * User entity: a formateur or an apprenant.
 *
 * Email is unique and stored in lower case. The password hash is never
 * selected by default, so it does not leak in API responses.
 */
@Schema({ timestamps: true })
export class User {
  /** Display name. */
  @Prop({ required: true, trim: true })
  nom: string;

  /** Unique, normalized email used to log in. */
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  /** Bcrypt hash of the password. Hidden from queries by default. */
  @Prop({ required: true, select: false })
  passwordHash: string;

  /** Role chosen at registration: FORMATEUR or APPRENANT. */
  @Prop({ required: true, enum: Role })
  role: Role;
}

export const UserSchema = SchemaFactory.createForClass(User);
