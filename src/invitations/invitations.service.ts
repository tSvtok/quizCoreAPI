import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ClassesService } from '../classes/classes.service';
import { InvitationStatus } from '../common/enums/invitation-status.enum';
import { Role } from '../common/enums/role.enum';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { UsersService } from '../users/users.service';
import { CreateInvitationDto } from './dto/create-invitation.dto';
import { Invitation } from './schemas/invitation.schema';

/**
 * Business rules for internal invitations.
 *
 * - Only the owner formateur invites to a class.
 * - The invited email must belong to an existing learner account.
 * - A learner already in the class cannot be invited again.
 * - One pending invitation maximum per (class, learner) pair, enforced
 *   by a partial unique index.
 * - Only the invited learner accepts or refuses, and only once.
 * - Accepting adds the learner to the class members; refusing does not.
 */
@Injectable()
export class InvitationsService {
  constructor(
    @InjectModel(Invitation.name) private invitationModel: Model<Invitation>,
    private classesService: ClassesService,
    private usersService: UsersService,
  ) {}

  /**
   * Invite a learner by email to a class owned by the formateur.
   * The invitation starts with status EN_ATTENTE.
   *
   * @throws NotFoundException when the class or the learner email is unknown
   * @throws BadRequestException when the email belongs to a formateur
   * @throws ConflictException when the learner is already a member or
   *         already has a pending invitation for this class
   */
  async create(classId: string, user: AuthUser, dto: CreateInvitationDto) {
    const classe = await this.classesService.findOwnedOrFail(classId, user);

    const apprenant = await this.usersService.findByEmail(dto.email);
    if (!apprenant) {
      throw new NotFoundException('No user found with this email');
    }
    if (apprenant.role !== Role.APPRENANT) {
      throw new BadRequestException('Only apprenants can be invited');
    }

    const alreadyMember = classe.apprenants.some(
      (a) => a.toString() === apprenant.id,
    );
    if (alreadyMember) {
      throw new ConflictException('This apprenant is already in the class');
    }

    try {
      return await this.invitationModel.create({
        classe: classe._id,
        apprenant: apprenant._id,
      });
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException('An invitation is already pending');
      }
      throw error;
    }
  }

  /**
   * List the invitations of a class owned by the formateur.
   */
  async findForClass(classId: string, user: AuthUser) {
    await this.classesService.findOwnedOrFail(classId, user);
    return this.invitationModel
      .find({ classe: classId })
      .populate('apprenant', 'nom email')
      .sort({ createdAt: -1 })
      .exec();
  }

  /**
   * List the invitations received by the connected learner.
   */
  findMine(user: AuthUser) {
    return this.invitationModel
      .find({ apprenant: user.id })
      .populate('classe', 'nom description')
      .sort({ createdAt: -1 })
      .exec();
  }

  /**
   * Accept an invitation and join the class.
   * Uses an atomic update on a pending invitation owned by this learner.
   */
  async accept(id: string, user: AuthUser) {
    const invitation = await this.respond(id, user, InvitationStatus.ACCEPTEE);
    await this.classesService.addMember(invitation.classe.toString(), user.id);
    return invitation;
  }

  /**
   * Refuse an invitation. The learner is not added to the class.
   */
  refuse(id: string, user: AuthUser) {
    return this.respond(id, user, InvitationStatus.REFUSEE);
  }

  /**
   * Change the status of a pending invitation of this learner.
   * @throws NotFoundException when the learner has no such invitation
   * @throws ConflictException when the invitation was already answered
   */
  private async respond(id: string, user: AuthUser, statut: InvitationStatus) {
    // One atomic update: only a pending invitation of this learner matches.
    const invitation = await this.invitationModel
      .findOneAndUpdate(
        { _id: id, apprenant: user.id, statut: InvitationStatus.EN_ATTENTE },
        { statut },
        { new: true },
      )
      .exec();

    if (!invitation) {
      const exists = await this.invitationModel.exists({
        _id: id,
        apprenant: user.id,
      });
      if (!exists) throw new NotFoundException('Invitation not found');
      throw new ConflictException('This invitation was already answered');
    }
    return invitation;
  }
}
