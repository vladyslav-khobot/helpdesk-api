# Development

For the first run see [Quick start](../README.md#quick-start).

## Project structure

```
src/
  modules/      features: auth, users, teams, tickets, health
  middlewares/  authorization, team access, request logs, errors
  db/           connection pool and transactions
  docs/         OpenAPI document
  shared/       schemas, types and helpers used by several modules
  tests/        test setup and factories
db/
  migrations/   SQL migrations
  helpers/      data generator and query plan report
```

Files of a module:

| File | Purpose |
|---|---|
| `*.router.ts` | endpoints |
| `*.repository.ts` | SQL queries |
| `*.schemas.ts` | Zod schemas of requests and responses |
| `*.validation.ts` | request validation |
| `*.docs.ts` | endpoint descriptions for `/docs` |
| `*.adapters.ts` | database rows to API objects |

A new endpoint needs a description in `*.docs.ts` and a check in `src/docs/tests/document.test.ts`.

## Environment variables

Copy `.env.example` to `.env`. If a value is invalid, the app does not start and prints the reason.

| Variable | Description | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection URL | required |
| `APP_NAME` | service name in logs and `/health` | `helpdesk-api` |
| `APP_ENV` | `development`, `rc` or `prod`. The session cookie is `Secure` in all of them except `development` | `development` |
| `HOST` | network interface to listen on, use `127.0.0.1` locally | `0.0.0.0` |
| `PORT` | port to listen on | `3000` |
| `LOG_LEVEL` | `trace`, `debug`, `info`, `warn`, `error`, `fatal` or `silent` | `info` |
| `SHUTDOWN_TIMEOUT_MS` | time to finish active requests on shutdown, `1000`–`25000` | `8000` |

`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` and `POSTGRES_PORT` are used only by Docker Compose for the local database.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | run with `.env` and readable logs |
| `npm start` | run in production: variables from the environment, JSON logs |
| `npm run check-types` | check TypeScript types |
| `npm run lint`, `npm run lint:fix` | check code style, fix it |
| `npm test`, `npm run test:watch` | run tests once, re-run them after changes |

Database scripts are described in [Database](database.md).

## Tests

```bash
cp .env.test.example .env.test
npm run db:up
npm test
```

Tests use a separate database from `.env.test`. It is created automatically and cleaned before each test, so its name must end with `_test`: tests refuse to run on any other database.
