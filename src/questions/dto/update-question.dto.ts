import { PartialType } from '@nestjs/swagger';
import { CreateQuestionDto } from './create-question.dto';

/** Payload to edit a question of a draft quiz. */
export class UpdateQuestionDto extends PartialType(CreateQuestionDto) {}
