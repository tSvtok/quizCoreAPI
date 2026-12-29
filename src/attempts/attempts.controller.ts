import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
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
import { AttemptsService } from './attempts.service';
import { SubmitAttemptDto } from './dto/submit-attempt.dto';

/**
 * HTTP routes for learner attempts and results.
 * Every route is reserved to learners and limited to their own data.
 */
@ApiTags('attempts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class AttemptsController {
  constructor(private attemptsService: AttemptsService) {}

  @Post('quizzes/:quizId/attempts')
  @Roles(Role.APPRENANT)
  @ApiOperation({
    summary: 'Submit my single attempt for a published quiz of my class',
  })
  @ApiCreatedResponse({ description: 'Attempt submitted and QCM auto-graded' })
  @ApiForbiddenResponse({ description: 'Not a member of the quiz class' })
  @ApiConflictResponse({
    description: 'Quiz not open, or attempt already submitted',
  })
  submit(
    @Param('quizId', ParseObjectIdPipe) quizId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: SubmitAttemptDto,
  ) {
    return this.attemptsService.submit(quizId, user, dto);
  }

  @Get('attempts/me')
  @Roles(Role.APPRENANT)
  @ApiOperation({ summary: 'List my finalized results only' })
  @ApiOkResponse({ description: 'Finalized attempts' })
  findMine(@CurrentUser() user: AuthUser) {
    return this.attemptsService.findMine(user);
  }

  @Get('attempts/me/:id')
  @Roles(Role.APPRENANT)
  @ApiOperation({ summary: 'Get one of my finalized results' })
  @ApiOkResponse({ description: 'Finalized attempt' })
  @ApiForbiddenResponse({ description: 'Result not final yet' })
  @ApiNotFoundResponse({ description: 'Attempt not found' })
  findOneMine(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.attemptsService.findOneMine(id, user);
  }
}
