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
import { ClassesService } from './classes.service';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';

/**
 * HTTP routes for classes: creation, reading, edition and member list.
 */
@ApiTags('classes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('classes')
export class ClassesController {
  constructor(private classesService: ClassesService) {}

  @Post()
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'Create a class (formateur only)' })
  @ApiCreatedResponse({ description: 'Class created with its unique code' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateClassDto) {
    return this.classesService.create(user, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List my classes (owned classes or joined classes)',
  })
  @ApiOkResponse({ description: 'List of classes' })
  findAll(@CurrentUser() user: AuthUser) {
    return this.classesService.findAllFor(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a class I own or that I joined' })
  @ApiOkResponse({ description: 'Class detail' })
  @ApiForbiddenResponse({ description: 'No access to this class' })
  @ApiNotFoundResponse({ description: 'Class not found' })
  findOne(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.classesService.findOneFor(id, user);
  }

  @Patch(':id')
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'Edit a class I own' })
  @ApiOkResponse({ description: 'Class updated' })
  @ApiForbiddenResponse({ description: 'Class not owned by the formateur' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateClassDto,
  ) {
    return this.classesService.update(id, user, dto);
  }

  @Get(':id/members')
  @Roles(Role.FORMATEUR)
  @ApiOperation({ summary: 'List the members of a class I own' })
  @ApiOkResponse({ description: 'Members with name and email' })
  @ApiForbiddenResponse({ description: 'Class not owned by the formateur' })
  findMembers(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.classesService.findMembers(id, user);
  }
}
