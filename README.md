# QuizCore API

REST API to manage classes, internal invitations, quizzes, attempts and
grading. Built with **NestJS**, **TypeScript**, **MongoDB** and **Mongoose**.

This project follows the Sprint 4 brief "QuizCore — API REST de gestion des
évaluations pédagogiques". The AI assistance challenge (section 10 of the
brief) is optional and is not implemented.

## Features

- Two roles: **FORMATEUR** (teacher) and **APPRENANT** (learner).
- Registration, JWT login, profile (`/auth/me`). Logout is done on the client
  side by deleting the token.
- Passwords hashed with bcrypt. JWT guard and role guard on protected routes.
- Classes owned by a formateur, with a unique generated code and member list.
- Internal invitations by email: no email, no external link, no token.
  A learner accepts or refuses in his own space.
- Quiz workflow: `BROUILLON` → `PUBLIE` → `CLOTURE`.
  Questions: QCM (single or multiple answer) and EXPLAIN (free text).
- One single immutable attempt per learner and per quiz.
- Automatic exact QCM grading (no partial score), manual EXPLAIN grading
  from 0 to the question maximum, final score and percentage once complete.
- Validation with DTO, class-validator and a global `ValidationPipe`.
- Swagger / OpenAPI documentation at `/api`.
- Demo seed data (`npm run seed`).

## Documentation

- **Code documentation**: every module, service, controller, schema, DTO,
  guard and enum has JSDoc comments that describe its role and its business rules.
- **OpenAPI / Swagger**: start the API and open
  [http://localhost:3000/api](http://localhost:3000/api).
- **UML**: class diagram in [docs/classeUML.png](docs/classeUML.png) and
  use case diagram in [docs/useCaseUML.png](docs/useCaseUML.png).

## Installation

```bash
npm install
cp .env.example .env
# edit .env (MONGODB_URI, JWT_SECRET, ...)
```

Requirements: Node.js 24+, MongoDB 8 (local or Docker).

Start MongoDB and the API with Docker:

```bash
JWT_SECRET=change-me docker compose up --build
```

## Environment variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | no | `3000` | HTTP port of the API |
| `MONGODB_URI` | yes | - | MongoDB connection string |
| `JWT_SECRET` | yes | - | Secret used to sign JWT tokens |
| `JWT_EXPIRES_IN` | no | `1d` | Token lifetime (e.g. `1d`, `12h`) |

`.env` is ignored by git. Only `.env.example` is committed.

## Run

```bash
npm run start:dev    # development with watch
npm run build        # compile to dist/
npm run start:prod   # run compiled API
```

## Seed demo data

```bash
npm run seed
```

The seed is idempotent (it stops if the demo formateur exists). It creates:

| Account | Password | Role | State |
| --- | --- | --- | --- |
| `formateur@quizcore.test` | `Password123!` | FORMATEUR | Owns the class |
| `apprenant@quizcore.test` | `Password123!` | APPRENANT | Member of the class |
| `apprenant2@quizcore.test` | `Password123!` | APPRENANT | Pending invitation |
| `apprenant3@quizcore.test` | `Password123!` | APPRENANT | Refused invitation |

It also creates the class **Dev Web 2026**, a published mixed quiz
(QCM single answer, QCM multiple answers, EXPLAIN) and a draft quiz.

## Architecture

```
src/
├── main.ts                 ValidationPipe, Swagger, bootstrap
├── app.module.ts           Config, MongoDB connection, module registry
├── common/                 Enums, guards, decorators, pipes, interfaces
├── users/                  User schema and UsersService
├── auth/                   Register, login, JWT strategy
├── classes/                Classes, unique code, members
├── invitations/            Internal invitations and answers
├── quizzes/                Quiz schema, Question schema, publication
├── questions/              Question CRUD and validation rules
├── attempts/               Attempt schema, unique submission, my results
├── grading/                QCM correction, EXPLAIN grading, final score
└── seed/seed.ts            Demo data script
```

Layers:

- **Controllers** handle HTTP requests and Swagger metadata.
- **Services** hold the business rules and throw HTTP exceptions.
- **Schemas** (Mongoose) model entities and indexes.
- **DTO** (class-validator) validate inputs; unknown fields are rejected.
- **Guards**: `JwtAuthGuard` authenticates, `RolesGuard` checks `@Roles()`.

### Data model

| Entity | Main fields | Relations |
| --- | --- | --- |
| User | nom, email (unique), passwordHash, role | - |
| Classe | nom, description, code (unique), formateur, apprenants[] | formateur → User, apprenants → User[] |
| Invitation | classe, apprenant, statut | classe → Classe, apprenant → User |
| Quiz | titre, description, statut, classe, formateur, publishedAt | classe → Classe, formateur → User |
| Question | quiz, enonce, type, points, propositions[], choixMultiple, consignesCorrection | quiz → Quiz |
| Attempt | quiz, classe, apprenant, reponses[], statut, scoreTotal, scoreMax, pourcentage | quiz → Quiz, classe → Classe, apprenant → User, reponses[].question → Question |

Indexes:

- `User.email` unique.
- `Classe.code` unique.
- `Invitation (classe, apprenant)` unique only for status `EN_ATTENTE`
  (one pending invitation maximum per pair).
- `Attempt (quiz, apprenant)` unique (one submission maximum per learner and quiz).

## Business rules

- **Accounts**: unique normalized email; bcrypt password hash; role defined by the API.
- **Classes**: owned by one formateur; a learner can join several classes.
- **Invitations**: existing learner account only; no duplicate membership;
  one pending invitation maximum; only the recipient accepts or refuses.
- **Quiz**: class must belong to the formateur; at least one question before
  publication; content frozen after publication; closed quiz accepts no submission.
- **Questions**: points > 0; QCM has at least two distinct propositions and
  at least one correct proposition; single-answer QCM has exactly one correct
  proposition; EXPLAIN is free text with optional correction guide.
- **Attempts**: learner must be a member; quiz must be published; all questions
  answered; one immutable submission per learner and quiz.
- **Grading**: QCM points only when the selected set equals the correct set
  (no partial score); EXPLAIN points between 0 and the question maximum;
  total and percentage computed when every answer is graded.
- **Security**: no action on classes, quizzes or results of others; correct
  answers and correction guides are never sent to a learner before submission.
  For a published quiz, a learner receives a sanitized version of the questions.

## HTTP errors

| Code | Usage |
| --- | --- |
| 400 | Invalid body, invalid id, broken business rule |
| 401 | Missing or invalid token, bad credentials |
| 403 | Wrong role, not owner, not member, result not final yet |
| 404 | Resource not found |
| 409 | Duplicate (email, class code, pending invitation, attempt), invalid state |

## Endpoints

`Bearer` means the route needs the header `Authorization: Bearer <accessToken>`.

### Auth

| Method | Route | Role | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | public | Create an account, returns a token |
| POST | `/auth/login` | public | Log in, returns a token |
| GET | `/auth/me` | Bearer | Get the connected profile |

### Classes

| Method | Route | Role | Description |
| --- | --- | --- | --- |
| POST | `/classes` | FORMATEUR | Create a class |
| GET | `/classes` | Bearer | My classes (owned or joined) |
| GET | `/classes/:id` | Bearer | One class (owner or member) |
| PATCH | `/classes/:id` | FORMATEUR owner | Edit nom / description |
| GET | `/classes/:id/members` | FORMATEUR owner | List members |

### Invitations

| Method | Route | Role | Description |
| --- | --- | --- | --- |
| POST | `/classes/:classId/invitations` | FORMATEUR owner | Invite a learner by email |
| GET | `/classes/:classId/invitations` | FORMATEUR owner | Invitations sent for the class |
| GET | `/invitations/me` | APPRENANT | My invitations |
| PATCH | `/invitations/:id/accept` | APPRENANT recipient | Accept and join the class |
| PATCH | `/invitations/:id/refuse` | APPRENANT recipient | Refuse without joining |

### Quizzes and questions

| Method | Route | Role | Description |
| --- | --- | --- | --- |
| POST | `/quizzes` | FORMATEUR owner of the class | Create a draft quiz |
| GET | `/quizzes` | Bearer | My quizzes / published quizzes of my classes |
| GET | `/quizzes/:id` | Bearer | Quiz + questions (answers hidden for apprenants) |
| PATCH | `/quizzes/:id` | FORMATEUR owner | Edit a draft quiz |
| PATCH | `/quizzes/:id/publish` | FORMATEUR owner | Publish a draft quiz |
| PATCH | `/quizzes/:id/close` | FORMATEUR owner | Close a published quiz |
| POST | `/quizzes/:quizId/questions` | FORMATEUR owner | Add a question to a draft quiz |
| GET | `/quizzes/:quizId/questions` | FORMATEUR owner | List questions with answers |
| PATCH | `/quizzes/:quizId/questions/:questionId` | FORMATEUR owner | Edit a question |
| DELETE | `/quizzes/:quizId/questions/:questionId` | FORMATEUR owner | Remove a question |

### Attempts and grading

| Method | Route | Role | Description |
| --- | --- | --- | --- |
| POST | `/quizzes/:quizId/attempts` | APPRENANT member | Submit my single attempt |
| GET | `/attempts/me` | APPRENANT | My finalized results |
| GET | `/attempts/me/:id` | APPRENANT owner | One finalized result |
| GET | `/grading/attempts?quizId=&classeId=` | FORMATEUR | Attempts of my classes |
| GET | `/grading/attempts/:id` | FORMATEUR owner | Attempt detail with answers |
| PATCH | `/grading/attempts/:attemptId/answers/:answerId` | FORMATEUR owner | Grade one EXPLAIN answer |

## Demo walkthrough

1. Log in as the formateur (or seed the data first).
2. Create a class: `POST /classes`.
3. Invite an existing learner: `POST /classes/:classId/invitations` with `{ "email": "apprenant@quizcore.test" }`.
4. Log in as the learner and accept: `PATCH /invitations/:id/accept`.
5. As the formateur, create a quiz: `POST /quizzes`, then add questions:
   - `POST /quizzes/:quizId/questions` with QCM (single and multiple),
   - `POST /quizzes/:quizId/questions` with EXPLAIN.
6. Publish: `PATCH /quizzes/:quizId/publish`.
7. As the learner, read the sanitized quiz: `GET /quizzes/:quizId`, then submit:
   `POST /quizzes/:quizId/attempts`. QCM answers are graded at once; the
   attempt stays `EN_ATTENTE_CORRECTION` while an EXPLAIN answer is not graded.
8. As the formateur, read the attempts: `GET /grading/attempts`, find the answer
   id in `GET /grading/attempts/:id`, then grade:
   `PATCH /grading/attempts/:attemptId/answers/:answerId` with `{ "points": 4, "commentaire": "..." }`.
9. As the learner, read the final result: `GET /attempts/me`.

Example request body for a mixed attempt:

```json
{
  "reponses": [
    { "question": "<qcmSingleId>", "propositionsChoisies": ["<propositionId>"] },
    { "question": "<qcmMultipleId>", "propositionsChoisies": ["<id1>", "<id2>", "<id3>"] },
    { "question": "<explainId>", "reponseTexte": "let est réassignable, const ne l'est pas." }
  ]
}
```

## Tests and quality

```bash
npm run build
npm run lint
npm run test
npm run test:e2e
```

The e2e test in `test/app.e2e-spec.ts` is the default Nest starter test and
needs a running MongoDB configured in `.env`.
