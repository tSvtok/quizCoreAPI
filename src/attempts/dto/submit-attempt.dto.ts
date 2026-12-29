import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/** One answer sent by the learner for one question. */
export class SubmittedAnswerDto {
  @ApiProperty({ example: '66f1a2b3c4d5e6f7a8b9c0d2' })
  @IsMongoId()
  question: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Selected proposition ids (QCM only)',
  })
  @IsOptional()
  @IsArray()
  @IsMongoId({ each: true })
  propositionsChoisies?: string[];

  @ApiPropertyOptional({
    description: 'Free text answer (EXPLAIN only)',
    example: 'const declare une constante.',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  reponseTexte?: string;
}

/** Payload to submit the single attempt of a learner for a quiz. */
export class SubmitAttemptDto {
  @ApiProperty({ type: [SubmittedAnswerDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SubmittedAnswerDto)
  reponses: SubmittedAnswerDto[];
}
