import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';
import { Classe, ClasseSchema } from './schemas/class.schema';

/**
 * ClassesModule owns the Classe entity and exports ClassesService for
 * invitations, quizzes and grading ownership checks.
 */
@Module({
  imports: [MongooseModule.forFeature([{ name: Classe.name, schema: ClasseSchema }])],
  controllers: [ClassesController],
  providers: [ClassesService],
  exports: [ClassesService],
})
export class ClassesModule {}