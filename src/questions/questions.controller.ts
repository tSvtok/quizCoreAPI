import {
  Body,
  Controller,
  Delete,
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
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { QuestionsService } from './questions.service';

/**
 * HTTP routes for the questions of a draft quiz.
 * All routes are reserved to the formateur who owns the quiz.
 */
@ApiTags('questions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('quizzes/:quizId/questions')
export class QuestionsController {
  constructor(private questionsService: QuestionsService) {}

  @Post()
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'Add a question to a draft quiz' })
  @ApiCreatedResponse({ description: 'Question created' })
  @ApiConflictResponse({ description: 'Quiz is not a draft' })
  create(
    @Param('quizId', ParseObjectIdPipe) quizId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateQuestionDto,
  ) {
    return this.questionsService.create(quizId, user, dto);
  }

  @Get()
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'List the questions of my quiz (with answers)' })
  @ApiOkResponse({ description: 'List of questions' })
  findAll(
    @Param('quizId', ParseObjectIdPipe) quizId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.questionsService.findAllForQuiz(quizId, user);
  }

  @Patch(':questionId')
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'Edit a question of a draft quiz' })
  @ApiOkResponse({ description: 'Question updated' })
  @ApiNotFoundResponse({ description: 'Question not found in this quiz' })
  @ApiConflictResponse({ description: 'Quiz is not a draft' })
  update(
    @Param('quizId', ParseObjectIdPipe) quizId: string,
    @Param('questionId', ParseObjectIdPipe) questionId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateQuestionDto,
  ) {
    return this.questionsService.update(quizId, questionId, user, dto);
  }

  @Delete(':questionId')
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'Remove a question from a draft quiz' })
  @ApiOkResponse({ description: 'Question removed' })
  @ApiNotFoundResponse({ description: 'Question not found in this quiz' })
  remove(
    @Param('quizId', ParseObjectIdPipe) quizId: string,
    @Param('questionId', ParseObjectIdPipe) questionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.questionsService.remove(quizId, questionId, user);
  }
}
