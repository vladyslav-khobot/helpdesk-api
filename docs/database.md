# Database

PostgreSQL 18, locally in Docker Compose. The schema is changed only by SQL migrations from `db/migrations`.

## Schema

```mermaid
erDiagram
  users ||--o{ sessions : "logs in"
  users ||--o{ team_members : "joins"
  teams ||--|{ team_members : "has"
  teams ||--o{ tickets : "owns"
  team_members |o--o{ tickets : "is assigned to"
  tickets ||--o{ ticket_comments : "has"

  users {
    uuid id PK
    text email UK
    text password_hash
  }
  sessions {
    uuid id PK
    uuid user_id FK
    bytea token_hash UK
    timestamptz expires_at
  }
  teams {
    uuid id PK
    text name
  }
  team_members {
    uuid team_id PK, FK
    uuid user_id PK, FK
    text role "owner | member"
  }
  tickets {
    uuid id PK
    uuid team_id FK
    uuid author_id FK
    uuid assignee_id FK
    text title
    text description
    text status "open | in_progress | closed"
    text priority "low | medium | high"
  }
  ticket_comments {
    uuid id PK
    uuid ticket_id FK
    uuid author_id FK
    text body
  }
```

- An assignee is linked to `team_members`, not to `users`: the foreign key `(team_id, assignee_id)` allows only members of the ticket's team.
- `author_id` in `tickets` and `ticket_comments` refers to `users`. These links and the `created_at` / `updated_at` columns are left out to keep the diagram simple.

## Scripts

| Script | Purpose |
|---|---|
| `npm run db:up` | start the database |
| `npm run db:stop` | stop it, the data stays |
| `npm run db:logs` | show database logs |
| `npm run db:psql` | open `psql` |
| `npm run db:migrate -- up` | apply new migrations, `-- down` rolls back the last one |
| `npm run db:seed` | add demo data |
| `npm run db:reset-demo` | restore only the demo data, other users and teams stay |
| `npm run db:reset` | **deletes all data**, applies migrations again and adds demo data |
| `npm run db:migrate:test`, `npm run db:reset:test` | the same for the test database from `.env.test` |

To delete the local database completely, run `docker compose down -v`. It is also needed after a change of `POSTGRES_USER`, `POSTGRES_PASSWORD` or `POSTGRES_DB`: Docker uses them only when the volume is created.

## Demo data

The seed creates a user `demo@example.com` with the password `demo-password-12345`, who owns the team `Demo team` with 6 tickets and 6 comments.

The team id is always `00000000-0000-7000-8000-000000000002`.

## Performance checks

Generate 100,000 tickets in a new team `Load test team`:

```bash
npm run db:reset               # deletes all data
npm run db:generate-tickets
```

`npm run db:explain` runs a query with `EXPLAIN (ANALYZE, BUFFERS)` and prints a readable report: what each step does, which index columns it uses, where the time goes and what to fix.

```bash
npm run db:explain -- "<SQL>" [--try "<SQL to run before the query>" ...]
```

- The query runs 3 times, each time in its own transaction that is **rolled back**, and the run with the median time is shown.
  The database is not changed, even by `INSERT`, `UPDATE` or `DELETE`.
- `--try` runs extra SQL before the query, for example drops or creates an index, so you can compare variants.
  Several statements can be separated with `;`. Every variant is rolled back as well.
- Write values right into the SQL: `$1` parameters are not supported.
- The connection is taken from `DATABASE_URL` in `.env`. To use another database: `DATABASE_URL=postgresql://... npm run db:explain -- "<SQL>"`.
- **Local database only**: `--try "DROP INDEX ..."` locks the table until the rollback.

Examples:
```bash
# The first page of the team tickets list (paste the team id from `SELECT id FROM teams WHERE name = 'Load test team'`)
npm run db:explain -- "SELECT id, title FROM tickets WHERE team_id = '<team id>' ORDER BY created_at DESC, id DESC LIMIT 21"

# Is the status index worth it? Compare it with no index and with another column order
npm run db:explain -- "SELECT id, title FROM tickets WHERE team_id = '<team id>' AND status = 'open' ORDER BY created_at DESC, id DESC LIMIT 21" \
  --try "DROP INDEX tickets_team_id_status_created_at_id_idx" \
  --try "DROP INDEX tickets_team_id_status_created_at_id_idx; CREATE INDEX ON tickets (team_id, created_at, id, status)"
```

The report:
- **Verdict**: ✅ good plan, ⚠️ works but has warnings, ❌ inefficient plan, with the execution time, pages read and rows returned.
- **Plan tree**, read from the bottom up. For every node:
  - what it does, its own rows, pages (8 kB blocks read from cache or disk) and time, without its children;
  - index columns: `✔ search` — used to find rows inside the index, `↕ order` — gives the `ORDER BY` order;
  - problems with `why` and `fix`.
- **Where the time goes**: the most expensive nodes.
- **Comparison** (only with `--try`): one line per variant.

Problems it reports:

| Level | Problem | Usual fix |
|-------|---------|-----------|
| ❌ | `Seq Scan` reads more than 1,000 rows | an index for the `WHERE` / `ORDER BY` columns |
| ❌ | a filter throws away 10× more rows than it returns | move the filtered column into the index |
| ❌ | a searched index column has an unused column before it | put the searched columns first |
| ❌ | `Sort` / `Aggregate` gets more than 1,000 rows | an index in the `ORDER BY` order; count only the rows of the page |
| ⚠️ | more than 5 pages read per returned row | check the column order of the index |
| ⚠️ | sort spilled to disk | fewer rows to sort, or more `work_mem` |
| ⚠️ | the planner's row estimate is 10× off | `ANALYZE` the table |
| ⚠️ | a node ran more than 1,000 times | check for a per-row subquery over many rows |

The thresholds are in `db/helpers/explain/explain.config.ts`. Small tables are not reported: for a few rows a `Seq Scan` is the right plan.
