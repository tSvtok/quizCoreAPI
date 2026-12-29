import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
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
import { GradeAnswerDto } from './dto/grade-answer.dto';
import { ListAttemptsQueryDto } from './dto/list-attempts-query.dto';
import { GradingService } from './grading.service';

/**
 * HTTP routes for the manual grading of EXPLAIN answers and the
 * consultation of attempts by the formateur.
 */
@ApiTags('grading')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.FORMATEUR)
@Controller('grading')
export class GradingController {
  constructor(private gradingService: GradingService) {}

  @Get('attempts')
  @ApiOperation({
    summary: 'List the attempts of my classes (optional quizId / classeId filters)',
  })
  @ApiOkResponse({ description: 'Attempts of my classes' })
  @ApiForbiddenResponse({ description: 'Class not owned by the formateur' })
  findAttempts(
    @CurrentUser() user: AuthUser,
    @Query() query: ListAttemptsQueryDto,
  ) {
    return this.gradingService.findAttemptsForFormateur(user, query);
  }

  @Get('attempts/:id')
  @ApiOperation({ summary: 'Get one attempt of my classes with its answers' })
  @ApiOkResponse({ description: 'Attempt detail' })
  @ApiForbiddenResponse({ description: 'Attempt not in my classes' })
  @ApiNotFoundResponse({ description: 'Attempt not found' })
  findOne(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.gradingService.findAttemptForFormateur(id, user);
  }

  @Patch('attempts/:attemptId/answers/:answerId')
  @ApiOperation({
    summary: 'Grade one EXPLAIN answer (0 to max points) and finalize when complete',
  })
  @ApiOkResponse({ description: 'Attempt updated' })
  @ApiForbiddenResponse({ description: 'Attempt not in my classes' })
  @ApiNotFoundResponse({ description: 'Attempt or answer not found' })
  gradeAnswer(
    @Param('attemptId', ParseObjectIdPipe) attemptId: string,
    @Param('answerId', ParseObjectIdPipe) answerId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: GradeAnswerDto,
  ) {
    return this.gradingService.gradeAnswer(attemptId, answerId, user, dto);
  }
}
