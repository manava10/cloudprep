# CloudPrep: free AWS certification mock tests

CloudPrep is a full-stack web app where students take full-length AWS certification mock tests for free.
Students sign up, verify their email and take timed mock exams. Each test ends with a score report broken down by exam domain.
Admins manage certifications, mock tests and questions from their own portal.

It ships with a 65-question **AWS Certified Cloud Practitioner (CLF-C02)** mock test, weighted like the official exam guide.
Admins can add other certifications from the admin portal, such as Solutions Architect Associate (SAA-C03) and Developer Associate (DVA-C02).

> CloudPrep is an unofficial practice project and is not affiliated with Amazon Web Services.

---

## Features

**Students**
- Sign up, verify by email (Gmail SMTP), log in, reset a forgotten password
- **Exam mode**: the real time limit (90 min for CLF-C02), a server-enforced deadline and auto-submit when time runs out.
  Correct answers stay hidden until you submit.
- **Practice mode**: no timer. Use "Check answer" to see whether you're right, with an explanation, a note on why each
  wrong option is wrong, the AWS services involved and a link to the AWS docs. Practice mode also shows each question's difficulty.
- Answer options are shuffled per attempt, and questions can include code blocks (IAM policies, CLI commands) and diagrams
- Time spent on each question is tracked (only while it's on screen) and shown in the report
- OMR-style answer sheet to jump between questions, flag questions for review, and see what's answered at a glance
- Answers save as you go, so you can close the tab and resume later
- Cross out options you've ruled out (button or right-click). This is saved per attempt in the browser.
- Warnings at 10, 5 and 1 minute left. The submit dialog lists unanswered and flagged questions so you can jump to them.
- Score report: an estimated scaled score (100–1000), pass/fail against the certification's pass mark, a per-domain breakdown,
  a per-difficulty breakdown, average time per question, and a review of every question with explanations and per-option notes.
  You can filter the review to incorrect, unanswered or flagged questions, or by domain or difficulty.
- Results page: a clickable grid of every question (right, wrong or skipped), a "focus next" callout for your weakest domain, and your score change since your last attempt
- Retake any test as often as you like. Question order is shuffled on every attempt.
- Dashboard with a score trend chart against the pass mark, a "Study next" panel ranking your domains across all attempts, unfinished tests and history
- Landing page lets visitors answer three real questions before signing up

**Admins**
- Create, edit, hide or delete **certifications**, with their exam-guide domains and weightings
- Create **mock tests** inside a certification, then publish, unpublish, duplicate or delete them
- Add, edit and delete **questions**: single answer or multiple response ("Choose TWO"), domain tag, explanation,
  difficulty, AWS service tags, reference link, image link and a "why" note per option
- **Bulk import** questions as JSON (paste or upload a file)
- Coverage panel showing how many questions each domain has compared with the exam-guide weighting
- Manage users (promote a user to admin or back to student) and see platform stats

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | React 19, React Router 7, Tailwind CSS 4, Vite, lucide-react |
| Backend | Java 17, Spring Boot 3.5, Spring Security (JWT, stateless), Spring Data JPA / Hibernate, Bean Validation, Spring Mail |
| Database | PostgreSQL 16 |
| Docs/tests | springdoc OpenAPI (Swagger UI), JUnit 5 + MockMvc integration test on H2 |
| DevOps | Docker, Docker Compose, Nginx |

## Architecture

```
React (Vite)  ──/api──►  Spring Boot REST API  ──JPA──►  PostgreSQL
   │                         │
   │ JWT in Authorization    ├── Spring Security filter (JWT → user, ROLE_USER / ROLE_ADMIN)
   │ header                  ├── AuthService ──► EmailService ──► Gmail SMTP
   │                         ├── CatalogService / AttemptService (student)
   │                         └── AdminCatalogService / AdminUserService (/api/admin/**)
```

**Data model:** `User` → `Attempt` (mode, deadline, score) → `AttemptAnswer` (selected option ids, flagged).
`Certification` → `ExamDomain`s and `MockTest`s → `Question` → `AnswerOption`. Email verification and password reset use one-time `VerificationToken`s.

**Design decisions worth talking about in an interview**
- **The server enforces the exam timer.** The deadline is stored when the attempt starts. Saving an answer after the deadline auto-submits the attempt and returns `409 TIME_UP`, so changing the browser clock doesn't help.
- **Correct answers never reach the browser during an exam.** The "session" DTO leaves out the `correct` flags. They are only sent in practice mode after "Check answer", or in the result after submitting.
- **Options are edited in place.** Admin edits keep option ids stable, so past attempts still show what the student picked.
- **No hints leak before you answer.** Service tags and per-option notes would give the answer away, so the API only sends them after "Check answer" or submit.
- **Seed upgrades never overwrite admin edits.** On startup the seeder fills in new fields (difficulty, tags, links, option notes) on already-seeded questions, but only where they are empty.
- **The scaled score is an estimate.** AWS's real scaled scoring isn't public, so CloudPrep maps the percentage linearly onto 100–1000.

---

## Run it

### Option A: Docker (one command)

Requires Docker Desktop.

```bash
cp .env.example .env      # optional: add Gmail settings (see below)
docker compose up --build
```

- App: http://localhost:3000
- Swagger UI: http://localhost:8080/swagger-ui.html
- Admin login: `admin@cloudprep.dev` / `Admin@12345`. Change it in `.env` before the first start.

### Option B: run locally (for development)

Requires **Java 17+**, **Maven 3.9+**, **Node 20+** and **PostgreSQL**.

1. **Database**
   ```bash
   # with Docker:
   docker run -d --name cloudprep-db -e POSTGRES_DB=cloudprep -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:16-alpine
   # or, in your own Postgres:  CREATE DATABASE cloudprep;
   ```
2. **Backend** (port 8080). Tables are created automatically, and the admin account and CLF-C02 test are seeded on first start.
   ```bash
   cd backend
   mvn spring-boot:run
   ```
   In IntelliJ, open the `backend` folder and run `CloudPrepApplication`.
   Set env vars (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `MAIL_*`, `JWT_SECRET`...) to override the defaults in
   `src/main/resources/application.yml`.
3. **Frontend** (port 5173). Vite proxies `/api` to `localhost:8080`, so no CORS setup is needed.
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. Open http://localhost:5173

**Without email set up**, `MAIL_ENABLED=false` (the default) prints the verification and reset links in the backend console:
```
[MAIL DISABLED] To: you@example.com | Subject: Verify your CloudPrep account | Link: http://localhost:5173/verify-email?token=...
```
Paste that link into the browser to verify.

### Sending real emails with Gmail

1. Turn on **2-Step Verification** for your Google account.
2. Create an **App Password** at https://myaccount.google.com/apppasswords. Google gives you 16 characters.
3. Set these (in `.env` for Docker, or as environment variables for `mvn spring-boot:run`):
   ```
   MAIL_ENABLED=true
   MAIL_USERNAME=yourname@gmail.com
   MAIL_PASSWORD=your16charapppassword
   MAIL_FROM=CloudPrep <yourname@gmail.com>
   ```
Gmail's free limit is about 500 emails a day, which is plenty for a student project.

### Tests

```bash
cd backend
mvn test
```
`FullFlowIntegrationTest` runs on in-memory H2. It registers a student, verifies the email, takes the seeded test with every answer correct, checks for 1000/1000, and checks that students can't call admin endpoints.

---

## Adding Solutions Architect / Developer Associate

1. Log in as admin, then go to **Certifications and tests → Add certification**.
2. Enter the values from the official exam guide. For example, SAA-C03: 130 min, 65 questions, pass mark 720, with domains
   *Design Secure Architectures 30%*, *Design Resilient Architectures 26%*, *Design High-Performing Architectures 24%* and
   *Design Cost-Optimized Architectures 20%*. Check the current AWS exam guide before entering them.
3. Open the certification, choose **New mock test**, then add questions one by one or use **Import JSON**.
4. When the coverage panel looks right, press **Publish test**.

### JSON import format

```json
[
  {
    "domain": "Design Secure Architectures",
    "text": "A company needs to ...?",
    "explanation": "Why the correct answer is correct.",
    "difficulty": "MEDIUM",
    "services": ["Amazon S3", "AWS KMS"],
    "referenceUrl": "https://docs.aws.amazon.com/...",
    "imageUrl": null,
    "options": [
      { "text": "Option A", "correct": true },
      { "text": "Option B", "correct": false, "explanation": "Why B is wrong." },
      { "text": "Option C", "correct": false, "explanation": "Why C is wrong." },
      { "text": "Option D", "correct": false, "explanation": "Why D is wrong." }
    ]
  }
]
```
- Only `text` and `options` are required. `difficulty` is `EASY`, `MEDIUM` or `HARD`. Links must start with `http(s)://`.
- In question text, wrap code in ``` fences on their own lines; use `backticks` for short inline code.
- `domain` must match a domain name of the certification (it isn't case-sensitive). Leave it out for an untagged question.
- A question with 2 or more correct options becomes multiple response automatically. You can also set `"type": "SINGLE"` or `"MULTIPLE"`.
- If any question is invalid, nothing is imported, and the error says which question failed.

You can also ship a new certification as a seed file. Put a JSON file shaped like
`backend/src/main/resources/seed/clf-c02.json` in that folder and it loads on startup if its `code` isn't in the database yet.

---

## API overview

All endpoints are under `/api`. Swagger UI lists every request and response shape.

| Area | Endpoints |
|---|---|
| Auth (public) | `POST /auth/register`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/login`, `POST /auth/forgot-password`, `POST /auth/reset-password` |
| Account | `GET/PUT /auth/me`, `POST /auth/change-password` |
| Catalog | `GET /public/certifications`, `GET /certifications`, `GET /certifications/{id}`, `GET /dashboard` |
| Attempts | `POST /attempts` (start or resume), `GET /attempts`, `GET /attempts/{id}`, `PUT /attempts/{id}/questions/{qid}`, `POST /attempts/{id}/questions/{qid}/check`, `POST /attempts/{id}/submit`, `GET /attempts/{id}/result`, `DELETE /attempts/{id}` |
| Admin | `GET /admin/stats`; CRUD `/admin/certifications`; `/admin/certifications/{id}/tests`; `/admin/tests/{id}` (+ `/duplicate`); `/admin/tests/{id}/questions` (+ `/import`); `/admin/questions/{id}`; `GET /admin/users`, `PATCH /admin/users/{id}/role` |

## Project structure

```
cloudprep/
├── docker-compose.yml
├── backend/                         Spring Boot API
│   └── src/main/java/com/cloudprep/
│       ├── auth/        register, verify email, login, password reset
│       ├── security/    JWT service + filter
│       ├── email/       Gmail SMTP email templates
│       ├── exam/        Certification, ExamDomain, MockTest, Question, AnswerOption
│       ├── attempt/     taking tests, grading, results
│       ├── catalog/     student-facing catalog and dashboard
│       ├── admin/       admin CRUD, import, users, stats
│       ├── config/      security, CORS, Swagger, data seeder
│       └── common/      error handling
│   └── src/main/resources/seed/clf-c02.json   65 CLF-C02 questions
└── frontend/                        React app
    └── src/
        ├── api/         fetch client + endpoint functions
        ├── auth/        auth context and route guards
        ├── components/  UI kit, app shell, tables
        └── pages/       public/, user/, admin/
```

## Deploying

- **Database:** Neon, Supabase or AWS RDS (PostgreSQL)
- **Backend:** Render, Railway or AWS Elastic Beanstalk/App Runner. Set `DB_URL`, `JWT_SECRET`, `FRONTEND_URL` and `MAIL_*`.
- **Frontend:** Vercel, Netlify or S3 + CloudFront. Build with `VITE_API_URL=https://your-backend-url`. Add a rewrite of all paths to `/index.html` so React Router works.

Before going live, change `JWT_SECRET` and the admin password. Consider switching `ddl-auto: update` to Flyway migrations.
