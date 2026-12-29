import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateInvitationDto } from './dto/create-invitation.dto';
import { InvitationsService } from './invitations.service';

/**
 * HTTP routes for internal invitations.
 *
 * A formateur invites an existing learner to one of his classes.
 * The learner sees his invitations and accepts or refuses them.
 * No email, external link or invitation token is used.
 */
@ApiTags('invitations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class InvitationsController {
  constructor(private invitationsService: InvitationsService) {}

  @Post('classes/:classId/invitations')
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'Invite an existing learner to my class' })
  @ApiCreatedResponse({ description: 'Invitation created (EN_ATTENTE)' })
  @ApiConflictResponse({
    description: 'Learner already in class or invitation already pending',
  })
  @ApiNotFoundResponse({ description: 'Class or learner email not found' })
  create(
    @Param('classId', ParseObjectIdPipe) classId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.invitationsService.create(classId, user, dto);
  }

  @Get('classes/:classId/invitations')
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'List the invitations sent for my class' })
  @ApiOkResponse({ description: 'Invitations with learner and status' })
  @ApiForbiddenResponse({ description: 'Class not owned by the formateur' })
  findForClass(
    @Param('classId', ParseObjectIdPipe) classId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invitationsService.findForClass(classId, user);
  }

  @Get('invitations/me')
  @Roles(Role.APPRENANT)
  @ApiOperation({ summary: 'List my invitations (learner space)' })
  @ApiOkResponse({ description: 'My invitations' })
  findMine(@CurrentUser() user: AuthUser) {
    return this.invitationsService.findMine(user);
  }

  @Patch('invitations/:id/accept')
  @Roles(Role.APPRENANT)
  @ApiOperation({ summary: 'Accept an invitation and join the class' })
  @ApiOkResponse({ description: 'Invitation accepted' })
  @ApiNotFoundResponse({ description: 'Invitation not found for this learner' })
  @ApiConflictResponse({ description: 'Invitation already answered' })
  accept(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invitationsService.accept(id, user);
  }

  @Patch('invitations/:id/refuse')
  @Roles(Role.APPRENANT)
  @ApiOperation({ summary: 'Refuse an invitation (no class membership)' })
  @ApiOkResponse({ description: 'Invitation refused' })
  @ApiNotFoundResponse({ description: 'Invitation not found for this learner' })
  @ApiConflictResponse({ description: 'Invitation already answered' })
  refuse(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invitationsService.refuse(id, user);
  }
}
