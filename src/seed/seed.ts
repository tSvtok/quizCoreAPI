import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { AuthService } from '../auth/auth.service';
import { ClassesService } from '../classes/classes.service';
import { QuestionType } from '../common/enums/question-type.enum';
import { Role } from '../common/enums/role.enum';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { InvitationsService } from '../invitations/invitations.service';
import { QuestionsService } from '../questions/questions.service';
import { QuizzesService } from '../quizzes/quizzes.service';
import { UserDocument } from '../users/schemas/user.schema';
import { UsersService } from '../users/users.service';

/**
 * Demo data for QuizCore.
 *
 * Run with: npm run seed
 *
 * Creates:
 * - 1 formateur and 3 apprenants (shared demo password)
 * - 1 class owned by the formateur
 * - 3 invitations: 1 accepted (learner is a member), 1 pending, 1 refused
 * - 1 published mixed quiz (QCM single, QCM multiple, EXPLAIN)
 * - 1 draft quiz with one QCM question
 *
 * The script is idempotent: if the demo formateur already exists, it stops.
 */

const DEMO_PASSWORD = 'Password123!';

const FORMATEUR = { nom: 'Sara Formateur', email: 'formateur@quizcore.test' };
const APPRENANT_MEMBER = {
  nom: 'Amine Membre',
  email: 'apprenant@quizcore.test',
};
const APPRENANT_PENDING = {
  nom: 'Lina EnAttente',
  email: 'apprenant2@quizcore.test',
};
const APPRENANT_REFUSED = {
  nom: 'Omar Refus',
  email: 'apprenant3@quizcore.test',
};

/** Build the AuthUser shape expected by services from a user document. */
function asAuthUser(user: UserDocument): AuthUser {
  return { id: user.id, nom: user.nom, email: user.email, role: user.role };
}

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  const usersService = app.get(UsersService);
  const authService = app.get(AuthService);
  const classesService = app.get(ClassesService);
  const invitationsService = app.get(InvitationsService);
  const quizzesService = app.get(QuizzesService);
  const questionsService = app.get(QuestionsService);

  const existing = await usersService.findByEmail(FORMATEUR.email);
  if (existing) {
    console.log('Seed already applied: demo data exists. Nothing to do.');
    await app.close();
    return;
  }

  // 1. Accounts (registration through AuthService hashes the password).
  await authService.register({
    ...FORMATEUR,
    password: DEMO_PASSWORD,
    role: Role.FORMATEUR,
  });
  await authService.register({
    ...APPRENANT_MEMBER,
    password: DEMO_PASSWORD,
    role: Role.APPRENANT,
  });
  await authService.register({
    ...APPRENANT_PENDING,
    password: DEMO_PASSWORD,
    role: Role.APPRENANT,
  });
  await authService.register({
    ...APPRENANT_REFUSED,
    password: DEMO_PASSWORD,
    role: Role.APPRENANT,
  });

  const formateur = asAuthUser(
    (await usersService.findByEmail(FORMATEUR.email))!,
  );
  const member = asAuthUser(
    (await usersService.findByEmail(APPRENANT_MEMBER.email))!,
  );
  const pending = asAuthUser(
    (await usersService.findByEmail(APPRENANT_PENDING.email))!,
  );
  const refused = asAuthUser(
    (await usersService.findByEmail(APPRENANT_REFUSED.email))!,
  );

  // 2. Class owned by the formateur.
  const classe = await classesService.create(formateur, {
    nom: 'Dev Web 2026',
    description: 'Promotion de septembre - soir',
  });

  // 3. Internal invitations: accepted, pending and refused.
  const invAccepted = await invitationsService.create(classe.id, formateur, {
    email: member.email,
  });
  await invitationsService.accept(invAccepted.id, member);

  await invitationsService.create(classe.id, formateur, {
    email: pending.email,
  });

  const invRefused = await invitationsService.create(classe.id, formateur, {
    email: refused.email,
  });
  await invitationsService.refuse(invRefused.id, refused);

  // 4. Published mixed quiz.
  const quiz = await quizzesService.create(formateur, {
    classe: classe.id,
    titre: 'Quiz JavaScript - bases',
    description: 'Variables, types et fonctions',
  });

  await questionsService.create(quiz.id, formateur, {
    enonce: 'Quel mot-clé déclare une constante en JavaScript ?',
    type: QuestionType.QCM,
    points: 2,
    choixMultiple: false,
    propositions: [
      { texte: 'var', estCorrecte: false },
      { texte: 'const', estCorrecte: true },
      { texte: 'let', estCorrecte: false },
    ],
  });

  await questionsService.create(quiz.id, formateur, {
    enonce: 'Quels types sont primitifs en JavaScript ?',
    type: QuestionType.QCM,
    points: 3,
    choixMultiple: true,
    propositions: [
      { texte: 'string', estCorrecte: true },
      { texte: 'number', estCorrecte: true },
      { texte: 'array', estCorrecte: false },
      { texte: 'boolean', estCorrecte: true },
    ],
  });

  await questionsService.create(quiz.id, formateur, {
    enonce: 'Explique la différence entre let et const.',
    type: QuestionType.EXPLAIN,
    points: 5,
    consignesCorrection:
      'La réponse doit citer la réassignation : let est réassignable, const ne l’est pas.',
  });

  await quizzesService.publish(quiz.id, formateur);

  // 5. Draft quiz (not visible by learners).
  const draftQuiz = await quizzesService.create(formateur, {
    classe: classe.id,
    titre: 'Quiz TypeScript - brouillon',
    description: 'À compléter avant publication',
  });
  await questionsService.create(draftQuiz.id, formateur, {
    enonce: 'Que fait le type unknown en TypeScript ?',
    type: QuestionType.QCM,
    points: 2,
    choixMultiple: false,
    propositions: [
      { texte: 'Il désactive le typage', estCorrecte: false },
      { texte: 'Il impose une vérification avant usage', estCorrecte: true },
    ],
  });

  console.log('Seed completed. Demo accounts (password: %s):', DEMO_PASSWORD);
  console.log('  formateur           : %s', FORMATEUR.email);
  console.log('  apprenant (member)  : %s', APPRENANT_MEMBER.email);
  console.log('  apprenant (pending) : %s', APPRENANT_PENDING.email);
  console.log('  apprenant (refused) : %s', APPRENANT_REFUSED.email);
  console.log('Class "%s" (code %s): %s', classe.nom, classe.code, classe.id);
  console.log('Published quiz "%s": %s', quiz.titre, quiz.id);
  console.log('Draft quiz "%s": %s', draftQuiz.titre, draftQuiz.id);

  await app.close();
}

bootstrap().catch((error) => {
  console.error('Seed failed:', error);
  process.exitCode = 1;
});
