import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

/**
 * Start the QuizCore HTTP server.
 *
 * - Applies a global ValidationPipe: unknown fields are rejected
 *   (forbidNonWhitelisted), and DTO transformations are enabled.
 * - Serves the OpenAPI documentation with Swagger UI at /api.
 * - Listens on PORT (default 3000).
 */
async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('QuizCore API')
    .setDescription(
      'REST API to manage classes, invitations, quizzes, attempts and grading',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api', app, SwaggerModule.createDocument(app, config), {
    swaggerOptions: { persistAuthorization: true },
  });

  app.enableShutdownHooks();

  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
