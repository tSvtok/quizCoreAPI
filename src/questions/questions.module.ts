import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Question, QuestionSchema } from '../quizzes/schemas/question.schema';
import { QuizzesModule } from '../quizzes/quizzes.module';
import { QuestionsController } from './questions.controller';
import { QuestionsService } from './questions.service';

/**
 * QuestionsModule owns the CRUD and validation of quiz questions.
 * It relies on QuizzesModule to check ownership and draft status.
 * QuestionsService is exported for the seed script.
 */
@Module({
  imports: [
    MongooseModule.forFeature([{ name: Question.name, schema: QuestionSchema }]),
    QuizzesModule,
  ],
  controllers: [QuestionsController],
  providers: [QuestionsService],
  exports: [QuestionsService],
})
export class QuestionsModule {}
