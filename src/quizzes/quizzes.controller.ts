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
import { CreateQuizDto } from './dto/create-quiz.dto';
import { UpdateQuizDto } from './dto/update-quiz.dto';
import { QuizzesService } from './quizzes.service';

/**
 * HTTP routes for quizzes: creation, reading, edition, publication and closure.
 */
@ApiTags('quizzes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('quizzes')
export class QuizzesController {
  constructor(private quizzesService: QuizzesService) {}

  @Post()
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'Create a draft quiz for one of my classes' })
  @ApiCreatedResponse({ description: 'Draft quiz created' })
  @ApiForbiddenResponse({ description: 'Class not owned by the formateur' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateQuizDto) {
    return this.quizzesService.create(user, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List my quizzes (formateur) or published quizzes of my classes (apprenant)',
  })
  @ApiOkResponse({ description: 'List of quizzes' })
  findAll(@CurrentUser() user: AuthUser) {
    return this.quizzesService.findAllFor(user);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a quiz with its questions (answers hidden for apprenants)',
  })
  @ApiOkResponse({ description: 'Quiz and questions' })
  @ApiForbiddenResponse({ description: 'No access to this quiz' })
  @ApiNotFoundResponse({ description: 'Quiz not found' })
  findOne(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.quizzesService.findOneFor(id, user);
  }

  @Patch(':id')
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'Edit a draft quiz (title, description)' })
  @ApiOkResponse({ description: 'Quiz updated' })
  @ApiConflictResponse({ description: 'Quiz is not a draft' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateQuizDto,
  ) {
    return this.quizzesService.update(id, user, dto);
  }

  @Patch(':id/publish')
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'Publish a draft quiz (needs at least one question)' })
  @ApiOkResponse({ description: 'Quiz published' })
  @ApiConflictResponse({ description: 'Quiz is not a draft' })
  publish(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.quizzesService.publish(id, user);
  }

  @Patch(':id/close')
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'Close a published quiz (no new submission)' })
  @ApiOkResponse({ description: 'Quiz closed' })
  @ApiConflictResponse({ description: 'Quiz is not published' })
  close(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.quizzesService.close(id, user);
  }
}
