import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** One proposition of a QCM question. */
export class PropositionDto {
  @ApiProperty({ example: 'const' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  texte: string;

  @ApiProperty({ example: false })
  @IsBoolean()
  estCorrecte: boolean;
}
