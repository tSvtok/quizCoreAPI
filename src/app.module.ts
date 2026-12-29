import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AttemptsModule } from './attempts/attempts.module';
import { AuthModule } from './auth/auth.module';
import { ClassesModule } from './classes/classes.module';
import { GradingModule } from './grading/grading.module';
import { InvitationsModule } from './invitations/invitations.module';
import { QuestionsModule } from './questions/questions.module';
import { QuizzesModule } from './quizzes/quizzes.module';
import { UsersModule } from './users/users.module';

/**
 * Root module of QuizCore API.
 *
 * Loads environment variables globally, connects to MongoDB with
 * MONGODB_URI, and registers every business module:
 * Users, Auth, Classes, Invitations, Quizzes, Questions, Attempts, Grading.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
      }),
    }),
    UsersModule,
    AuthModule,
    ClassesModule,
    InvitationsModule,
    QuizzesModule,
    QuestionsModule,
    AttemptsModule,
    GradingModule,
  ],
})
export class AppModule {}
