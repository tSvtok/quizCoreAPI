import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** Payload to create a quiz in draft status. */
export class CreateQuizDto {
  @ApiProperty({ example: '66f1a2b3c4d5e6f7a8b9c0d1', description: 'Class id' })
  @IsMongoId()
  classe: string;

  @ApiProperty({ example: 'Quiz JavaScript - bases' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  titre: string;

  @ApiPropertyOptional({ example: 'Variables, types et fonctions' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}
