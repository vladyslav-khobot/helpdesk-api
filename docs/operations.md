# Operations

## Docker image

The image contains production dependencies, the source code and migrations. The app runs as the non-root `node` user. Secrets are never stored in the image: pass them as environment variables.

```bash
docker build -t helpdesk-api:local .
docker run --rm -p 3000:3000 \
  -e DATABASE_URL=postgresql://helpdesk:helpdesk@host.docker.internal:5432/helpdesk \
  helpdesk-api:local
```

## Deploy

The app runs on Render, the database on Neon. Every push to `main` starts the CI workflow:

1. Check types, code style, migrations and tests.
2. Apply migrations to the production database.
3. Start the deploy on Render, which builds the image.

If a step fails, the next ones do not run. Migrations are applied while the old version still works, so they must be compatible with it.

## Demo data

The `Reset demo data` workflow restores the [demo data](database.md#demo-data) in production every day at 03:00 UTC. It can also be started by hand: **Actions → Reset demo data → Run workflow**.

The script deletes the demo user, the demo team and the teams where the demo user is the only owner, then runs `db/seed.sql`. Everything happens in one transaction, so an error leaves the old data in place. The reset and the deploy never run at the same time.

## Health checks

- `GET /health`: the process is alive. It does not use the database.
- `GET /health/ready`: the app can process requests. It returns `503` if the database does not answer in 2 seconds or the app is shutting down.

## Graceful shutdown

On `SIGTERM` or `SIGINT` the app stops accepting connections, finishes active requests, closes the database pool and exits with code `0`. If it takes longer than `SHUTDOWN_TIMEOUT_MS`, the exit code is `1`. The timeout must be less than the kill timeout of the platform.

## Logs

Logs are JSON lines in stdout. Every request is logged once, after the response:

```json
{"level":30,"time":1798108563441,"service":"Helpdesk API","env":"prod","reqId":"adee9037-f74d-420e-831e-ece9da9df296","method":"GET","path":"/health/ready","status":200,"durationMs":14.4,"msg":"request completed"}
```

- Authorized requests also have `userId`.
- Responses with status `5xx` have the `error` level, all others `info`.
- Passwords, cookies and database error details are redacted.

Every response has the `X-Request-Id` header: use it to find the logs of the request. A client can send its own id in the same header (1–128 letters, digits, `-` and `_`).
