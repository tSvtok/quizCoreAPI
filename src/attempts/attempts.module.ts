import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClassesModule } from '../classes/classes.module';
import { GradingModule } from '../grading/grading.module';
import { QuizzesModule } from '../quizzes/quizzes.module';
import { Attempt, AttemptSchema } from './schemas/attempt.schema';
import { AttemptsController } from './attempts.controller';
import { AttemptsService } from './attempts.service';

/**
 * AttemptsModule owns the Attempt entity, the unique submission and the
 * learner result routes. It uses GradingModule for the QCM correction
 * and the final score computation.
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Attempt.name, schema: AttemptSchema },
    ]),
    QuizzesModule,
    ClassesModule,
    GradingModule,
  ],
  controllers: [AttemptsController],
  providers: [AttemptsService],
})
export class AttemptsModule {}
