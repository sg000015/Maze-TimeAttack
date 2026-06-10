# Maze Time Attack

Nest API and Next static frontend for a quiz time-attack service.

## Structure

- `apps/frontend`: Next.js App Router frontend that builds to static files for S3.
- `apps/backend`: NestJS API with MongoDB, answer validation, timers, progress tracking, and rankings.
- `docker-compose.yml`: Backend runtime that connects to the shared MongoDB server.

## Core flow

1. A player enters a nickname and password.
2. If the nickname does not exist, it is registered immediately.
3. If the nickname already exists, the password must match.
4. The frontend opens a problem and the backend starts or resumes the timed attempt.
5. The backend validates submitted answers, handles timeout state, and stores solve metadata.
6. Rankings are computed per problem and overall.

## Problem format

Store problems directly in the remote MongoDB `timeattack.problems` collection using this shape:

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

There is no automatic seeder now. Add, update, or remove problems directly in MongoDB.

## Local development

Backend env:

1. Copy `apps/backend/.env.example` to `apps/backend/.env`.
2. Fill in `MONGO_USER` and `MONGO_PASSWORD` for `mongodb://3.36.136.95:27017/timeattack?authSource=admin`.
3. Keep `PORT` and `FRONTEND_ORIGIN` as needed for your local machine.

Create the `timeattack` database on the existing MongoDB instance:

1. Open a privileged MongoDB connection to `3.36.136.95:27017` in DataGrip or `mongosh`.
2. Edit `apps/backend/scripts/init-timeattack.mongosh.js` and replace `CHANGE_ME` with the app password you want to use.
3. Run the script. It creates or updates the `timeattack_app` user, creates the `timeattack.problems` collection on first write, and upserts one sample problem.

Example with `mongosh`:

```bash
mongosh "mongodb://ADMIN_USER:ADMIN_PASSWORD@3.36.136.95:27017/admin?authSource=admin" --file apps/backend/scripts/init-timeattack.mongosh.js
```

Frontend env:

1. Copy `apps/frontend/.env.example` to `apps/frontend/.env.local`.
2. Set `NEXT_PUBLIC_API_BASE_URL` to your backend API base URL.
3. Default local ports are frontend `5001` and backend `5000`.

Run locally:

```bash
npm run dev
```

Or run each service separately:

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

Run only the backend container against the shared MongoDB server:

```bash
docker compose up --build
```

The container reads `apps/backend/.env`, listens on port `5000`, and connects to the shared MongoDB server at `3.36.136.95`.

## API summary

- `POST /api/auth/session`: register or log in with nickname and password.
- `GET /api/auth/me`: validate the current bearer session.
- `POST /api/auth/logout`: clear the current bearer session.
- `GET /api/problems`: fetch problem list and per-player state.
- `POST /api/problems/:problemId/open`: start or resume a timed attempt.
- `POST /api/problems/:problemId/submit`: validate an answer.
- `POST /api/problems/:problemId/timeout`: mark timeout from the client timer.
- `GET /api/rankings`: fetch per-problem and overall rankings.