import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateQuizDto } from './create-quiz.dto';

/** Payload to edit a draft quiz. The class cannot be changed. */
export class UpdateQuizDto extends PartialType(
  OmitType(CreateQuizDto, ['classe'] as const),
) {}
