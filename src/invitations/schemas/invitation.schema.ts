import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { InvitationStatus } from '../../common/enums/invitation-status.enum';

/** Mongoose document type for an invitation. */
export type InvitationDocument = HydratedDocument<Invitation>;

/**
 * Invitation entity: an internal request for a learner to join a class.
 *
 * It starts with status EN_ATTENTE. The invited learner accepts
 * (ACCEPTEE, membership added) or refuses (REFUSEE, no membership).
 */
@Schema({ timestamps: true })
export class Invitation {
  /** Class the learner is invited to. */
  @Prop({ type: Types.ObjectId, ref: 'Classe', required: true, index: true })
  classe: Types.ObjectId;

  /** Invited learner. */
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  apprenant: Types.ObjectId;

  /** Current status of the invitation. */
  @Prop({
    required: true,
    enum: InvitationStatus,
    default: InvitationStatus.EN_ATTENTE,
  })
  statut: InvitationStatus;
}

export const InvitationSchema = SchemaFactory.createForClass(Invitation);

// Only one PENDING invitation per (class, learner) pair.
InvitationSchema.index(
  { classe: 1, apprenant: 1 },
  {
    unique: true,
    partialFilterExpression: { statut: InvitationStatus.EN_ATTENTE },
  },
);
