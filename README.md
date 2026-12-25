# Helpdesk API

![Helpdesk API: backend for team support with teams, roles, tickets, assignees and comments](docs/images/banner.png)

[![CI](https://github.com/vladyslav-khobot/helpdesk-api/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vladyslav-khobot/helpdesk-api/actions/workflows/ci.yml)

Backend API for a team support platform: users work in teams, create tickets, assign and discuss them.

**Status:** in development. The core features are ready and deployed, see the [roadmap](#roadmap).

**Try it:** open the [interactive API docs](https://helpdesk-api-t26o.onrender.com/docs) and run `POST /auth/login` with the demo account:

```
demo@example.com / demo-password-12345
```

Feel free to change anything: the demo data is restored every day. The service runs on free plans, so the first request after a pause can take about a minute.

![Log in with the demo account, find open tickets and create a new one in the API docs](docs/images/demo.gif)

## Stack

TypeScript · Node.js · Express 5 · PostgreSQL 18 · Zod · Vitest · Docker · GitHub Actions · Render · Neon

## Highlights

- **Team isolation.** Every ticket query is limited to one team. Someone else's team returns `404`, so the API does not reveal that it exists.
- **Sessions and passwords.** Server-side sessions in an HttpOnly cookie, only the token hash is stored. Passwords are hashed with argon2id.
- **Integrity in the database.** A composite foreign key guarantees that an assignee is a member of the team. Row locks keep at least one owner in a team, even with parallel requests.
- **Cursor pagination.** Stable order and indexes for every filter. Queries are plain SQL, checked with `EXPLAIN` on 100,000 tickets.
- **Docs that match the code.** The OpenAPI document is generated from the same Zod schemas that validate requests, and tests compare it with real responses.
- **Tests on a real database.** API tests run against PostgreSQL, both locally and in CI.
- **Automatic deploy.** After the checks pass on `main`, CI applies migrations and deploys the Docker image. The app has structured logs, a readiness check and graceful shutdown.

## How it works

```mermaid
flowchart TB
  ci["GitHub Actions"] -->|"deploy"| api
  ci -->|"migrations"| db[("PostgreSQL on Neon")]
  client["Client or /docs page"] -->|"HTTPS + session cookie"| api

  subgraph api["Express API on Render"]
    direction LR
    auth["Session"] --> member["Team membership"] --> zod["Zod validation"] --> sql["SQL queries"]
  end

  api --> db
```

The database schema is described in [Database](docs/database.md#schema).

## Quick start

You need Node.js 24.7+ and Docker.

```bash
git clone https://github.com/vladyslav-khobot/helpdesk-api.git
cd helpdesk-api
npm ci
cp .env.example .env
npm run db:up       # start PostgreSQL
npm run db:reset    # apply migrations and add demo data
npm run dev
```

Open http://127.0.0.1:3000/docs and run `POST /auth/login` with the example body. The browser keeps the session, so all other endpoints work right on the page.

## Documentation

- [API rules](docs/api.md): authorization, permissions, errors, pagination
- [Development](docs/development.md): project structure, environment variables, scripts, tests
- [Database](docs/database.md): migrations, demo data, performance checks
- [Operations](docs/operations.md): Docker image, deploy, health checks, logs

## Roadmap

- [x] Tickets and comments with filters and pagination
- [x] Users, sessions, teams and roles
- [x] Authors and assignees
- [x] Automatic deploy and API docs
- [ ] Ticket history (audit log)
- [ ] Protection from conflicting updates (optimistic locking) and repeated requests (idempotency keys)
- [ ] Background jobs and notifications
- [ ] Rate limiting and metrics
