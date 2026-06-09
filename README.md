# Maze Time Attack

Nest API and Next static frontend for a quiz time-attack service.

## Structure

- `apps/frontend`: Next.js App Router frontend that builds to static files for S3.
- `apps/backend`: NestJS API with MongoDB, answer validation, timers, progress tracking, and rankings.
- `docker-compose.yml`: Local or server-side backend + MongoDB runtime.

## Core flow

1. A player enters a nickname and password.
2. If the nickname does not exist, it is registered immediately.
3. If the nickname already exists, the password must match.
4. The frontend opens a problem and the backend starts or resumes the timed attempt.
5. The backend validates submitted answers, handles timeout state, and stores solve metadata.
6. Rankings are computed per problem and overall.

## Problem format

Backend seed data uses this shape:

```ts
{
  _id: "maze-01",
  title: "...",
  imagePath: "/problems/maze-01.svg",
  answers: ["north", "북쪽"],
  timeLimitSeconds: 90,
  hint: "...",
  releaseAt: null,
  isActive: true,
}
```

Edit [apps/backend/src/problems/problem.seed.ts](apps/backend/src/problems/problem.seed.ts) to add or replace problems.

## Local development

Backend env:

1. Copy `apps/backend/.env.example` to `apps/backend/.env` if you want to override defaults.
2. Start MongoDB locally or use Docker Compose.

Frontend env:

1. Copy `apps/frontend/.env.example` to `apps/frontend/.env.local`.
2. Set `NEXT_PUBLIC_API_BASE_URL` to your backend API base URL.

Run locally:

```bash
npm run dev:backend
npm run dev:frontend
```

Build locally:

```bash
npm run build:backend
npm run build:frontend
```

Frontend build output is generated in `apps/frontend/out` and is ready for S3 upload.

## Docker backend

Run the backend and MongoDB together:

```bash
docker compose up --build
```

The backend will listen on port `3001` and connect to MongoDB through the internal Docker network.

## API summary

- `POST /api/auth/session`: register or log in with nickname and password.
- `GET /api/auth/me`: validate the current bearer session.
- `POST /api/auth/logout`: clear the current bearer session.
- `GET /api/problems`: fetch problem list and per-player state.
- `POST /api/problems/:problemId/open`: start or resume a timed attempt.
- `POST /api/problems/:problemId/submit`: validate an answer.
- `POST /api/problems/:problemId/timeout`: mark timeout from the client timer.
- `GET /api/rankings`: fetch per-problem and overall rankings.