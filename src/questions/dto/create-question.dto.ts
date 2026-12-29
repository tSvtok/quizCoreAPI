import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { QuestionType } from '../../common/enums/question-type.enum';
import { PropositionDto } from '../../quizzes/dto/proposition.dto';

/** Payload to add a question to a draft quiz. */
export class CreateQuestionDto {
  @ApiProperty({ example: 'Que signifie const en JavaScript ?' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  enonce: string;

  @ApiProperty({ enum: QuestionType, example: QuestionType.QCM })
  @IsEnum(QuestionType)
  type: QuestionType;

  @ApiProperty({ example: 2, description: 'Score strictly greater than 0' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  points: number;

  @ApiPropertyOptional({
    type: [PropositionDto],
    description: 'Required for QCM: at least two distinct propositions',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PropositionDto)
  propositions?: PropositionDto[];

  @ApiPropertyOptional({
    example: false,
    description: 'QCM only: true for multiple answers, false for one answer',
  })
  @IsOptional()
  @IsBoolean()
  choixMultiple?: boolean;

  @ApiPropertyOptional({
    example: 'La réponse doit citer la notion de constante.',
    description: 'EXPLAIN only: optional correction guide',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  consignesCorrection?: string;
}
