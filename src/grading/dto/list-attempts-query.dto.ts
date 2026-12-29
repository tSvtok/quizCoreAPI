import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional } from 'class-validator';

/** Optional filters for the formateur attempt list. */
export class ListAttemptsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by quiz id' })
  @IsOptional()
  @IsMongoId()
  quizId?: string;

  @ApiPropertyOptional({ description: 'Filter by class id' })
  @IsOptional()
  @IsMongoId()
  classeId?: string;
}
