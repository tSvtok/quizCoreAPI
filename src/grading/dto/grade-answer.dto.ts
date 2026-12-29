import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

/** Payload to grade one EXPLAIN answer. */
export class GradeAnswerDto {
  @ApiProperty({
    example: 3,
    description: 'Points from 0 to the maximum of the question',
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  points: number;

  @ApiPropertyOptional({ example: 'Bonne réponse, ajoute un exemple.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  commentaire?: string;
}
