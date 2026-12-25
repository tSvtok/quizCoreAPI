import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { InvitationStatus } from '../../common/enums/invitation-status.enum';

export type InvitationDocument = HydratedDocument<Invitation>;

@Schema({ timestamps: true })
export class Invitation {
  @Prop({ type: Types.ObjectId, ref: 'Classe', required: true, index: true })
  classe: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  apprenant: Types.ObjectId;

  @Prop({
    required: true,
    enum: InvitationStatus,
    default: InvitationStatus.EN_ATTENTE,
  })
  statut: InvitationStatus;
}

export const InvitationSchema = SchemaFactory.createForClass(Invitation);

// Only one PENDING invitation per (class, learner)
InvitationSchema.index(
  { classe: 1, apprenant: 1 },
  {
    unique: true,
    partialFilterExpression: { statut: InvitationStatus.EN_ATTENTE },
  },
);