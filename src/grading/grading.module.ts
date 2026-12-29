import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Attempt, AttemptSchema } from '../attempts/schemas/attempt.schema';
import { ClassesModule } from '../classes/classes.module';
import { GradingController } from './grading.controller';
import { GradingService } from './grading.service';

/**
 * GradingModule owns the correction rules and the formateur grading routes.
 * It exposes GradingService to AttemptsModule (auto-grading at submission).
 */
@Module({
  imports: [
    MongooseModule.forFeature([{ name: Attempt.name, schema: AttemptSchema }]),
    ClassesModule,
  ],
  controllers: [GradingController],
  providers: [GradingService],
  exports: [GradingService],
})
export class GradingModule {}
