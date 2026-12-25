import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateInvitationDto } from './dto/create-invitation.dto';
import { InvitationsService } from './invitations.service';

@ApiTags('invitations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class InvitationsController {
  constructor(private invitationsService: InvitationsService) {}

  @Post('classes/:classId/invitations')
  @Roles(Role.FORMATEUR)
  create(
    @Param('classId', ParseObjectIdPipe) classId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.invitationsService.create(classId, user, dto);
  }

  @Get('classes/:classId/invitations')
  @Roles(Role.FORMATEUR)
  findForClass(
    @Param('classId', ParseObjectIdPipe) classId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invitationsService.findForClass(classId, user);
  }

  @Get('invitations/me')
  @Roles(Role.APPRENANT)
  findMine(@CurrentUser() user: AuthUser) {
    return this.invitationsService.findMine(user);
  }

  @Patch('invitations/:id/accept')
  @Roles(Role.APPRENANT)
  accept(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invitationsService.accept(id, user);
  }

  @Patch('invitations/:id/refuse')
  @Roles(Role.APPRENANT)
  refuse(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.invitationsService.refuse(id, user);
  }
}