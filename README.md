# Helpdesk-API
## Backend API for a team support platform. Built with TypeScript, Node.js and PostgreSQL.

**Live API:** https://helpdesk-api-t26o.onrender.com (try [/health/ready](https://helpdesk-api-t26o.onrender.com/health/ready))

It runs on free Render and Neon plans, so the first request after a pause can take about a minute.

### Requirements
- Node.js: `v.24.x.x` or higher
- filled `.env` (see `.env.example`)

### Application start
- clone the repository
- install dependencies (`npm i`)
- create `.env` file in the root project folder and fill the variables. See `.env.example` as a sample
- start the database and apply migrations (see [First run](#first-run))
- run `npm run dev`

`npm run dev` reads `.env` and prints readable logs. `npm run start` is the production command: it takes variables only from the environment and prints logs as JSON.

---

### Development
- Use the `npm run check-types` script to check your changes for the TypeScript errors.
- Use the `npm run lint` script to check your changes for ESLint errors.
- Use the `npm run lint:fix` script to check your changes for ESLint errors and fix errors automatically (where possible).

#### Environment variables
- APP_NAME: your app name
- APP_ENV: current execution environment (`development`, `rc`, `prod`)
- HOST: network interface to listen on (`0.0.0.0` by default). Use `127.0.0.1` locally
- PORT: port which server will listen to (`3000` by default)
- LOG_LEVEL: `trace`, `debug`, `info`, `warn`, `error`, `fatal` or `silent` (`info` by default)
- SHUTDOWN_TIMEOUT_MS: max time to finish active requests on shutdown, from `1000` to `25000` ms (`8000` by default). Must be less than the platform kill timeout

The session cookie gets the `Secure` flag in every environment except `development`.

##### Runtime errors
If one of required environment variables is passed with invalid value - application won't run and will throw the error with the issue description. For example:
```
Error: App start error.
...
[cause]: [ { field: 'PORT', message: 'Port must be an integer value.' } ]
```

---

### Database
The application uses PostgreSQL and Docker containers to work with database. To run the connection you have to fill the environment variables and have installed Docker, and Docker Compose.

#### Environment variables
- POSTGRES_USER: database username
- POSTGRES_PASSWORD: database user password
- POSTGRES_DB: database name
- POSTGRES_PORT: database connection port (5432 by default)
- DATABASE_URL: database connection URL

#### Scripts to work with database
- `npm run db:up` - starts the Docker containers and open the connection port for the database.
- `npm run db:stop` - closes the connection and stop containers.
- `npm run db:psql` - allows to enter the database and operate with its tables in terminal.
- `npm run db:seed` - creates a demo user, a demo team and mock tickets with comments for testing purposes (see [Tickets](#tickets)).
- `npm run db:migrate` - runs the `node-pg-migrate` script in the `db/migrations` folder. The exact command has to be passed manually, for example: `npm run db:migrate -- up`.
- `npm run db:migrate:test` - runs the `node-pg-migrate` script in the `db/migrations` folder for the test database from `.env.test`. The exact command has to be passed manually, for example: `npm run db:migrate:test -- up`.
- `npm run db:reset` - rolls back all migrations, applies them again, and if all finished with success - runs the seed.
- `npm run db:reset:test` - rolls back all migrations and applies them again in the test database (from `.env.test`).

**Important**: Docker uses credentials that were passed from environment variables when the volume was created for the first time.
If you would like to update one of `POSTGRES_` variables after the docker volume was created - you have to either update them in database manually as well, or remove volumes and recreate the containers.

#### Scripts for database reset
`docker compose down` - removes all containers.
`docker compose down -v` - removes all containers **and all related data, including tables**.

#### First run
For the first application run, you have to call the next scripts to up connection and prefill the database:
- `npm run db:up`
- `npm run db:reset` - reset and apply again all migrations, and seeds the database with mock data. **DANGER** - removes all existing data!
- `npm run dev`

---

### Docker image
The image contains only production dependencies, the source code and migrations. The app runs as the non-root `node` user.

Build the image:
```bash
docker build -t helpdesk-api:local .
```

Run it with the local database (`npm run db:up`):
```bash
docker run --rm --name helpdesk -p 3000:3000 -e APP_ENV=prod -e DATABASE_URL=postgresql://helpdesk:helpdesk@host.docker.internal:5432/helpdesk helpdesk-api:local
```

Secrets are never stored in the image: pass them as environment variables.

#### Graceful shutdown
On `SIGTERM` or `SIGINT` the app stops accepting new connections, finishes active requests, closes the database pool and exits with code `0`. If it takes longer than `SHUTDOWN_TIMEOUT_MS`, the app exits with code `1`.

---

### Ticket format

- id: uuid string, example: `f47ac10b-58cc-4372-a567-0e02b2c3d479`;
- teamId: uuid string, the team the ticket belongs to;
- title: string;
- description: string;
- status: string, available values: `open | in_progress | closed`;
- priority: string, available values: `low | medium | high`;
- authorId: uuid string or `null`, the user who created the ticket. `null` if the user was deleted;
- assigneeId: uuid string or `null`, the team member responsible for the ticket. `null` if nobody is assigned;
- createdAt: date string;
- updatedAt: date string.

### Ticket comment format

- id: uuid string, example: `f47ac10b-58cc-4372-a567-0e02b2c3d479`;
- ticketId: uuid string, example: `f34dc10b-58cc-4372-a567-0e02b2c3d479`;
- body: string;
- author: object `{ id, email }` of the user who wrote the comment, or `null` if the user was deleted;
- createdAt: date string.

### User format

- id: uuid string, example: `f47ac10b-58cc-4372-a567-0e02b2c3d479`;
- email: string, example: `bob@gmail.com`;
- createdAt: date string;
- updatedAt: date string.

**Note:** password is saving in `argon2id` hash which is never returned by API.

### Team format

- id: uuid string, example: `f47ac10b-58cc-4372-a567-0e02b2c3d479`;
- name: string, 1-100 symbols;
- role: string, the current user role in the team, available values: `owner | member`;
- createdAt: date string;
- updatedAt: date string.

### Team member format

- userId: uuid string, example: `f47ac10b-58cc-4372-a567-0e02b2c3d479`;
- email: string, example: `bob@example.com`;
- role: string, available values: `owner | member`;
- joinedAt: date string.

---

### API Endpoints

#### Health check
Method: `GET`

URL: `{{HOST_NAME}}/health` (f.e. `http://127.0.0.1:3000/health`)

Response: 200, `JSON`

Example:
```
{
  "status": "ok",
  "service": "helpdesk-api"
}
```

Testing: `curl -i http://127.0.0.1:3000/health`

This check doesn't use the database: it only shows that the process is alive.

#### Readiness check
Method: `GET`

URL: `{{HOST_NAME}}/health/ready` (f.e. `http://127.0.0.1:3000/health/ready`)

Shows if the app can process requests: checks the database connection with a 2 seconds timeout.

Response: 200, `JSON`
```
{
  "status": "ok",
  "checks": { "database": "ok" }
}
```

Response: 503, the database is not available:
```
{
  "status": "unavailable",
  "checks": { "database": "error" }
}
```

Response: 503, the app is shutting down:
```
{
  "status": "shutting_down"
}
```

Testing: `curl -i http://127.0.0.1:3000/health/ready`

---

#### Users
Registration doesn't require authorization: it is the first step to get an account.

##### 1. Create user

Method: `POST`

URL: `{{HOST_NAME}}/users` (f.e. `http://127.0.0.1:3000/users`)

Body (`JSON`)
A JSON object with fields:
- email (required). Max 254 symbols;
- password (required) Min 15, max 64 symbols.

Example:
```
{
  "email": "bob@gmail.com",
  "password": "BFHUbfhjkfgjbdjhbfe4ierjfg"
}
```

Response: 201, `JSON`

Example:
```
Response:
{
  "data": {
    "id": "string",
    "email": "string",
    "createdAt": "2026-11-18T11:19:42.562Z",
    "updatedAt": "2026-11-18T11:19:42.562Z"
  }
}
```

Response: 400, `JSON`

Example:
```
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request body is invalid",
    "details": [
      { "field": "email", "message": "Email is required." }
    ]
  }
}
```

Response: 409, `JSON`

Example:
```
{
  "error": {
    "code": "EMAIL_TAKEN",
    "message": "The passed email is already taken."
  }
}
```

Testing:
```
curl -i -X POST http://127.0.0.1:3000/users \
  -H 'Content-Type: application/json' \
  -d '{"email":"string","password":"string"}'
```

Notes:
- email will be trimmed and converted to lower case, so that `Bob@gmail.com` and `bob@gmail.com` - the same values;
- if user with the passed email already exists in database - request will return `409` status;
- passed password length will be validated. A new user will be created with the `argon2id` password hash which is never returned by API;
- if one or more body fields are invalid - request will return `400` status.

---

#### Auth
Some endpoints require authorization. These endpoints create, check and remove the user session.

##### 1. Log in
Method: `POST`

URL: `{{HOST_NAME}}/auth/login` (f.e. `http://127.0.0.1:3000/auth/login`)

Body (`JSON`)
A JSON object with fields:
- email (required). Max 254 symbols;
- password (required) Min 1, max 64 symbols.

Example:
```
{
  "email": "bob@gmail.com",
  "password": "BFHUbfhjkfgjbdjhbfe4ierjfg"
}
```

Response: 200, `JSON`

Example:
```
{
  "data": {
    "id": "string",
    "email": "string",
    "createdAt": "2026-11-18T11:19:42.562Z",
    "updatedAt": "2026-11-18T11:19:42.562Z"
  }
}
```

Response: 400, `JSON`

Example:
```
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request body is invalid",
    "details": [
      { "field": "email", "message": "Email is required." }
    ]
  }
}
```

Response: 401, `JSON`

Example:
```
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Email or password is incorrect"
  }
}
```

Testing:
```
curl -i -c cookies.txt -X POST http://127.0.0.1:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"bob@gmail.com","password":"BFHUbfhjkfgjbdjhbfe4ierjfg"}'
```

Notes:
- returns the same `401` for an unknown email and for a wrong password; this is intentional;
- refreshes the user password hash if settings were changed;
- removes expired sessions for the current user;
- sets a cookie with the current session token:
  - name: `sid`;
  - `HttpOnly`, `SameSite=Lax`, `Path=/`;
  - `Secure` - only for `NODE_ENV=production`;
  - `expires` - 7 days after the login, no prolongation;
  - database stores only the token's `SHA-256`.

##### 2. Log out
Method: `POST`

URL: `{{HOST_NAME}}/auth/logout` (f.e. `http://127.0.0.1:3000/auth/logout`)

Response: 204 (no content)

Testing:
```
curl -i -b cookies.txt -X POST http://127.0.0.1:3000/auth/logout
```

Notes:
- removes user session by token;
- clears the `sid` cookie;
- returns `204` regardless of the cookie or session existence.

##### 3. Me
Method: `GET`

URL: `{{HOST_NAME}}/auth/me` (f.e. `http://127.0.0.1:3000/auth/me`)

Response: 200, `JSON`

Example:
```
{
  "data": {
    "id": "string",
    "email": "string",
    "createdAt": "2026-11-18T11:19:42.562Z",
    "updatedAt": "2026-11-18T11:19:42.562Z"
  }
}
```

Response: 401, `JSON`

Example:
```
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "User is unauthorized."
  }
}
```

Testing: `curl -i -b cookies.txt http://127.0.0.1:3000/auth/me`

Notes:
- helps to define if the current user is authorized.

---

#### Teams
All team endpoints require authorization: add `-b cookies.txt` to every request (see [Auth](#auth)).

Access rules:
- a user who is not a member of the team gets `404 TEAM_NOT_FOUND`, the same as for a team that does not exist. This is intentional: the API doesn't reveal which teams exist;
- a member without enough rights gets `403 FORBIDDEN`;
- a team always has at least one owner.

| Action | owner | member | not a member |
|---|---|---|---|
| See the team and its members | ✅ | ✅ | 404 |
| Add a member, change a role | ✅ | 403 | 404 |
| Remove a member | ✅ | only themselves (leave the team) | 404 |
| Delete the team | ✅ | 403 | 404 |

##### 1. Create a team
Method: `POST`

URL: `{{HOST_NAME}}/teams` (f.e. `http://127.0.0.1:3000/teams`)

Body (`JSON`)
A JSON object with fields:
- name (required). Trimmed, 1-100 symbols.

Example:
```
{
  "name": "Support"
}
```

Response: 201, `JSON`, header `Location: /teams/:teamId`

Example:
```
{
  "data": {
    "id": "string",
    "name": "Support",
    "createdAt": "2026-12-14T11:19:42.562Z",
    "updatedAt": "2026-12-14T11:19:42.562Z"
  }
}
```

Response: 400, `JSON`

Example:
```
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request body is invalid.",
    "details": [
      { "field": "name", "message": "Team name is required" }
    ]
  }
}
```

Testing:
```
curl -i -b cookies.txt -X POST http://127.0.0.1:3000/teams \
  -H 'Content-Type: application/json' \
  -d '{"name":"Support"}'
```

Notes:
- the user who creates the team becomes its `owner`;
- the team and the owner membership are created atomically in one query.

---
##### 2. My teams
Method: `GET`

URL: `{{HOST_NAME}}/teams` (f.e. `http://127.0.0.1:3000/teams`)

Response: 200, `JSON`

Example:
```
{
  "data": [
    {
      "id": "string",
      "name": "Support",
      "createdAt": "2026-12-14T11:19:42.562Z",
      "updatedAt": "2026-12-14T11:19:42.562Z",
      "role": "owner"
    }
  ]
}
```

Testing: `curl -i -b cookies.txt http://127.0.0.1:3000/teams`

Notes:
- returns only the teams where the current user is a member, newest first;
- no pagination: a user is expected to have a few teams.

---
##### 3. Team
Method: `GET`

URL: `{{HOST_NAME}}/teams/:teamId` (f.e. `http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b`)

Response: 200, `JSON`

Example:
```
{
  "data": {
    "id": "string",
    "name": "Support",
    "createdAt": "2026-12-14T11:19:42.562Z",
    "updatedAt": "2026-12-14T11:19:42.562Z",
    "role": "member"
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TEAM_NOT_FOUND",
    "message": "Team is not found."
  }
}
```

Testing: `curl -i -b cookies.txt http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b`

---
##### 4. Delete a team
Method: `DELETE`

URL: `{{HOST_NAME}}/teams/:teamId` (f.e. `http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b`)

Only for owners.

Response: 204, No Content

Response: 403, `JSON`

Example:
```
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Operation is forbidden."
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TEAM_NOT_FOUND",
    "message": "Team is not found."
  }
}
```

Testing:
```
curl -i -b cookies.txt -X DELETE http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b
```

Notes:
- all memberships of the team are removed with it.

---
##### 5. Team members
Method: `GET`

URL: `{{HOST_NAME}}/teams/:teamId/members` (f.e. `http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/members`)

Response: 200, `JSON`

Example:
```
{
  "data": [
    {
      "userId": "string",
      "email": "bob@example.com",
      "role": "owner",
      "joinedAt": "2026-12-14T11:19:42.562Z"
    }
  ]
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TEAM_NOT_FOUND",
    "message": "Team is not found."
  }
}
```

Testing: `curl -i -b cookies.txt http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/members`

---
##### 6. Add a team member
Method: `POST`

URL: `{{HOST_NAME}}/teams/:teamId/members` (f.e. `http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/members`)

Only for owners.

Body (`JSON`)
A JSON object with fields:
- email (required). Email of a registered user, max 254 symbols;
- role (optional). `owner | member`, default `member`.

Example:
```
{
  "email": "bob@example.com",
  "role": "member"
}
```

Response: 201, `JSON`

Example:
```
{
  "data": {
    "userId": "string",
    "email": "bob@example.com",
    "role": "member",
    "joinedAt": "2026-12-14T11:19:42.562Z"
  }
}
```

Response: 400, `JSON`

Example:
```
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request body is invalid.",
    "details": [
      { "field": "email", "message": "Email is required." }
    ]
  }
}
```

Response: 403, `JSON`

Example:
```
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Operation is forbidden."
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "USER_NOT_FOUND",
    "message": "User not found"
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TEAM_NOT_FOUND",
    "message": "Team is not found."
  }
}
```

Response: 409, `JSON`

Example:
```
{
  "error": {
    "code": "ALREADY_MEMBER",
    "message": "User is already member of the team."
  }
}
```

Testing:
```
curl -i -b cookies.txt -X POST http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/members \
  -H 'Content-Type: application/json' \
  -d '{"email":"bob@example.com"}'
```

Notes:
- email is trimmed and converted to lower case before the search;
- the user must be registered (`POST /users`); invitations are not supported yet.

---
##### 7. Change a member role
Method: `PATCH`

URL: `{{HOST_NAME}}/teams/:teamId/members/:userId` (f.e. `http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/members/04f1ee62-4ee5-7b74-8b7a-fbca80babe43`)

Only for owners.

Body (`JSON`)
A JSON object with fields:
- role (required). `owner | member`.

Example:
```
{
  "role": "owner"
}
```

Response: 200, `JSON`

Example:
```
{
  "data": {
    "userId": "string",
    "email": "bob@example.com",
    "role": "owner",
    "joinedAt": "2026-12-14T11:19:42.562Z"
  }
}
```

Response: 400, `JSON`

Example:
```
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request body is invalid.",
    "details": [
      { "field": "role", "message": "Role can be one of the values: member, owner" }
    ]
  }
}
```

Response: 403, `JSON`

Example:
```
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Operation is forbidden."
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "MEMBER_NOT_FOUND",
    "message": "Member is not found."
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TEAM_NOT_FOUND",
    "message": "Team is not found."
  }
}
```

Response: 409, `JSON`

Example:
```
{
  "error": {
    "code": "LAST_OWNER",
    "message": "User is the last owner of the team."
  }
}
```

Testing:
```
curl -i -b cookies.txt -X PATCH http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/members/04f1ee62-4ee5-7b74-8b7a-fbca80babe43 \
  -H 'Content-Type: application/json' \
  -d '{"role":"owner"}'
```

Notes:
- the last owner can't be demoted, the request returns `409 LAST_OWNER`;
- concurrent role changes in one team are processed one by one, so two owners can't demote each other at the same time and leave the team without an owner.

---
##### 8. Remove a team member
Method: `DELETE`

URL: `{{HOST_NAME}}/teams/:teamId/members/:userId` (f.e. `http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/members/04f1ee62-4ee5-7b74-8b7a-fbca80babe43`)

Owners can remove any member. A member can remove only themselves (leave the team).

Response: 204, No Content

Response: 403, `JSON`

Example:
```
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Operation is forbidden."
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "MEMBER_NOT_FOUND",
    "message": "Member is not found."
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TEAM_NOT_FOUND",
    "message": "Team is not found."
  }
}
```

Response: 409, `JSON`

Example:
```
{
  "error": {
    "code": "LAST_OWNER",
    "message": "User is the last owner of the team."
  }
}
```

Testing:
```
curl -i -b cookies.txt -X DELETE http://127.0.0.1:3000/teams/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/members/04f1ee62-4ee5-7b74-8b7a-fbca80babe43
```

Notes:
- the last owner can't leave the team: promote another member first or delete the team.

---

#### Tickets
Tickets belong to a team, so every ticket URL starts with the team: `/teams/:teamId/tickets`. All ticket endpoints require authorization: add `-b cookies.txt` to every request (see [Auth](#auth)).

Access rules:
- the team is taken only from the URL. A `teamId` field in the request body is ignored, and a ticket never moves to another team;
- a user who is not a member of the team gets `404 TEAM_NOT_FOUND` (see [Teams](#teams));
- a ticket or a comment of another team returns `404 TICKET_NOT_FOUND`, even if the user is a member of the team in the URL;
- when a team is deleted, its tickets and their comments are deleted too;
- the author of a ticket or a comment is always the current user. Author fields in the request body are ignored;
- only a member of the same team can be an assignee. The database guarantees it with a foreign key to the team membership;
- when an assignee leaves the team or is removed from it, their tickets stay in the team without an assignee;
- when a user is deleted, their tickets and comments stay, and `authorId` / `author` become `null`.

| Action | owner | member | not a member |
|---|---|---|---|
| Create, see and update tickets | ✅ | ✅ | 404 |
| Assign a ticket | ✅ | ✅ | 404 |
| Delete a ticket | ✅ | 403 | 404 |
| Create and see comments | ✅ | ✅ | 404 |
| Delete own comments | ✅ | ✅ | 404 |
| Delete comments of others | ✅ | 403 | 404 |

The seed (`npm run db:reset`) creates a demo owner `demo@example.com` with password `demo-password-12345` and the team `Demo team` with id `00000000-0000-7000-8000-000000000002`. Three demo tickets are assigned to the demo user. The examples below use this team:
```
curl -i -c cookies.txt -X POST http://127.0.0.1:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@example.com","password":"demo-password-12345"}'
```

##### 1. Create a ticket
Method: `POST`

URL: `{{HOST_NAME}}/teams/:teamId/tickets` (f.e. `http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets`)

Body (`JSON`)
A JSON object with fields:
- title (required);
- description (required);
- priority (optional, `medium` by default);
- assigneeId (optional, uuid of a team member or `null`, `null` by default).

Example:
```
{
  "title": "string",
  "description": "string",
  "assigneeId": "01a1ee62-4ee5-7b74-8b7a-fbca80babe4b"
}
```

Response: 201, `JSON`

Example:
```
Headers:
Location: /teams/<teamId>/tickets/<id>

Response:
{
  "data": {
    "id": "string",
    "teamId": "string",
    "title": "string",
    "description": "string",
    "status": "open",
    "priority": "medium",
    "authorId": "string",
    "assigneeId": "string",
    "createdAt": "2026-11-18T11:19:42.562Z",
    "updatedAt": "2026-11-18T11:19:42.562Z"
  }
}
```

Response: 400, `JSON`

Example:
```
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request body is invalid",
    "details": [
      { "field": "title", "message": "Title is required" }
    ]
  }
}
```

Response: 422, `JSON`

Example:
```
{
  "error": {
    "code": "ASSIGNEE_NOT_MEMBER",
    "message": "Assignee must be a member of the team"
  }
}
```

Testing:
```
curl -i -b cookies.txt -X POST http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets \
  -H 'Content-Type: application/json' \
  -d '{"title":"string","description":"string"}'
```

Notes:
- the new ticket is created in the team from the URL and is available by the `Location` URL;
- the current user becomes the ticket author;
- if `assigneeId` is not a member of the team - request will return `422` status;
- body values will be validated and trimmed before the ticket creation;
- if one or more body fields are invalid - request will return `400` status.

##### 2. Tickets list
Method: `GET`

Query parameters:
- limit: from 1 to 100 (default: 20). API returns `limit` rows max;
- status: `open | in_progress | closed` (optional);
- priority: `low | medium | high` (optional);
- assignee: `me | none | <user uuid>` (optional). `me` - tickets of the current user, `none` - tickets without an assignee;
- cursor: last base64 string returned by API in `"meta"` (optional, `null` on the last page).

URL: `{{HOST_NAME}}/teams/:teamId/tickets` (f.e. `http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets?limit=20&status=open&priority=medium&assignee=me&cursor=base64Url`)

Response: 200, `JSON`

Example:
```
{
  "data": [
    {
      "id": "string",
      "teamId": "string",
      "title": "string",
      "description": "string",
      "status": "open",
      "priority": "medium",
      "commentsCount": 3,
      "authorId": "string",
      "assigneeId": null,
      "createdAt": "2026-11-18T11:19:42.562Z",
      "updatedAt": "2026-11-18T11:19:42.562Z"
    }
  ],
  "meta": {
    "nextCursor": "base64Url"
  }
}
```

Response: 400, `JSON`

Example:
```
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Query parameters are invalid",
    "details": [
      { "field": "limit", "message": "Too small: expected number to be >=1" }
    ]
  }
}
```

Notes:
- returns tickets of the team from the URL only;
- ticket item has aggregated `commentsCount` field. It's returned for the `list` endpoint only.

Testing:

- `curl -i -b cookies.txt 'http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets?limit=10'`;
- my tickets: `curl -i -b cookies.txt 'http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets?assignee=me'`;
- save current cursor from `meta` in response;
- `curl -i -b cookies.txt 'http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets?limit=10&cursor=ey...y39'`;

##### 3. Ticket
Method: `GET`

URL: `{{HOST_NAME}}/teams/:teamId/tickets/:ticketId` (f.e. `http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b`)

Response: 200, `JSON`

Example:
```
{
  "data": {
    "id": "string",
    "teamId": "string",
    "title": "string",
    "description": "string",
    "status": "open",
    "priority": "medium",
    "authorId": "string",
    "assigneeId": "string",
    "createdAt": "2026-11-18T11:19:42.562Z",
    "updatedAt": "2026-11-18T11:19:42.562Z"
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TICKET_NOT_FOUND",
    "message": "Ticket is not found"
  }
}
```

Testing: `curl -i -b cookies.txt http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b`

##### 4. Update a ticket
Method: `PUT`

URL: `{{HOST_NAME}}/teams/:teamId/tickets/:ticketId` (f.e. `http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b`)

Body (`JSON`)
A JSON object with fields:
- title (required);
- description (required);
- status (required);
- priority (required);
- assigneeId (required, uuid of a team member or `null` to remove the assignee).

Example:
```
{
  "title": "string",
  "description": "string",
  "status": "open",
  "priority": "medium",
  "assigneeId": null
}
```

Response: 200, `JSON`

Example:
```
Response:
{
  "data": {
    "id": "string",
    "teamId": "string",
    "title": "string",
    "description": "string",
    "status": "open",
    "priority": "medium",
    "authorId": "string",
    "assigneeId": null,
    "createdAt": "2026-11-18T11:19:42.562Z",
    "updatedAt": "2026-11-18T11:19:42.562Z"
  }
}
```

Response: 400, `JSON`

Example:
```
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request body is invalid",
    "details": [
      { "field": "title", "message": "Title is required" }
    ]
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TICKET_NOT_FOUND",
    "message": "Ticket is not found"
  }
}
```

Response: 422, `JSON`

Example:
```
{
  "error": {
    "code": "ASSIGNEE_NOT_MEMBER",
    "message": "Assignee must be a member of the team"
  }
}
```

Testing:
```
curl -i -b cookies.txt -X PUT http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b \
  -H 'Content-Type: application/json' \
  -d '{"title":"string","description":"string","status":"open","priority":"medium","assigneeId":null}'
```

Notes:
- `PUT` replaces the whole ticket, so `assigneeId` is required: a missing field returns `400` instead of removing the assignee silently;
- the author never changes;
- body values will be validated and trimmed before the ticket update;
- if one or more body fields are invalid - request will return `400` status.

##### 5. Delete a ticket
Method: `DELETE`

URL: `{{HOST_NAME}}/teams/:teamId/tickets/:ticketId` (f.e. `http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b`)

Response: 204, No Content

Response: 403, `JSON`

Example:
```
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Operation is forbidden."
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TICKET_NOT_FOUND",
    "message": "Ticket is not found"
  }
}
```

Testing:
```
curl -i -b cookies.txt -X DELETE http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b
```

Notes:
- only a team owner can delete a ticket, a member gets `403`;
- ticket comments are deleted together with the ticket.

---
##### 6. Create a ticket comment
Method: `POST`

URL: `{{HOST_NAME}}/teams/:teamId/tickets/:ticketId/comments` (f.e. `http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments`)

Body (`JSON`)
A JSON object with fields:
- body (required).

Example:
```
{
  "body": "string"
}
```

Response: 201, `JSON`

Example:
```
{
  "data": {
    "id": "string",
    "ticketId": "string",
    "body": "string",
    "author": {
      "id": "string",
      "email": "string"
    },
    "createdAt": "2026-11-18T11:19:42.562Z"
  }
}
```

Response: 400, `JSON`

Example:
```
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request body is invalid",
    "details": [
      { "field": "body", "message": "Comment body is required" }
    ]
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TICKET_NOT_FOUND",
    "message": "Ticket is not found"
  }
}
```

Testing:
```
curl -i -b cookies.txt -X POST http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments \
  -H 'Content-Type: application/json' \
  -d '{"body":"string"}'
```

Notes:
- body values will be validated and trimmed before the comment creation;
- if fields are invalid - request will return `400` status;
- a new comment updates the ticket `updatedAt`;
- the current user becomes the comment author.

##### 7. Ticket comments
Method: `GET`

URL: `{{HOST_NAME}}/teams/:teamId/tickets/:ticketId/comments` (f.e. `http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments`)

Response: 200, `JSON`

Example:
```
{
  "data": [
    {
      "id": "string",
      "ticketId": "string",
      "body": "string",
      "author": {
        "id": "string",
        "email": "string"
      },
      "createdAt": "2026-11-18T11:19:42.562Z"
    }
  ]
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TICKET_NOT_FOUND",
    "message": "Ticket is not found"
  }
}
```

Testing: `curl -i -b cookies.txt http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments`

##### 8. Delete a ticket comment
Method: `DELETE`

URL: `{{HOST_NAME}}/teams/:teamId/tickets/:ticketId/comments/:commentId` (f.e. `http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments/04f1ee62-4ee5-7b74-8b7a-fbca80babe43`)

Response: 204, No Content

Response: 403, `JSON`

Example:
```
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Operation is forbidden."
  }
}
```

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TICKET_NOT_FOUND",
    "message": "Ticket is not found"
  }
}
```

```
{
  "error": {
    "code": "TICKET_COMMENT_NOT_FOUND",
    "message": "Ticket comment not found"
  }
}
```

Testing:
```
curl -i -b cookies.txt -X DELETE http://127.0.0.1:3000/teams/00000000-0000-7000-8000-000000000002/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments/04f1ee62-4ee5-7b74-8b7a-fbca80babe43
```

Notes:
- the comment must belong to the ticket from the URL, otherwise the request returns `TICKET_COMMENT_NOT_FOUND`;
- a member can delete only their own comments. The owner can delete any comment of the team, including comments of deleted users.

---

### Logging and unknown requests processing
Logs are written to stdout as JSON, one line per event. Every request is logged once, after the response is sent:
```json
{"level":30,"time":1798108563441,"service":"Helpdesk API","env":"prod","reqId":"adee9037-f74d-420e-831e-ece9da9df296","method":"GET","path":"/health/ready","status":200,"durationMs":14.4,"msg":"request completed"}
```
- `userId` is added for authorized requests;
- responses with status `5xx` are logged with the `error` level, all others with `info`;
- passwords, cookies and database error details are redacted.

Every response has the `X-Request-Id` header, use it to find all logs of the request. The client can pass its own id in the same request header (1-128 characters: letters, digits, `-` and `_`), otherwise a UUID is generated.

If an endpoint with the passed URL doesn't exist, the service will return `404` status with the next response:
```
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Route not found"
  }
}
```

---

### Errors
The service returns errors in the next format:
```
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Error message"
  }
}
```

General statuses and codes are described in the table:

|Status|Code|Message|
|------|----|-----|
|400|INVALID_JSON|Request body must be a valid JSON object or array|
|413|PAYLOAD_TOO_LARGE|Request body is too large|
|400-499 (excluding 413)|REQUEST_ERROR|Request could not be processed|
|500|INTERNAL_ERROR|Internal server error|

There are other codes that are not covered by the general handler and have their own ones:
- VALIDATION_ERROR
- TICKET_NOT_FOUND
- TICKET_COMMENT_NOT_FOUND
- EMAIL_TAKEN
- USER_NOT_FOUND
- NOT_FOUND
- INVALID_CREDENTIALS
- UNAUTHORIZED
- FORBIDDEN
- TEAM_NOT_FOUND
- MEMBER_NOT_FOUND
- ALREADY_MEMBER
- LAST_OWNER
- ASSIGNEE_NOT_MEMBER

### Auto tests
The project has API tests and unit tests for helpers. To run tests locally, use:
- create `.env.test` file and fill variables (see `.env.test.example`);
- `npm run db:up`;
- `npm run test` or `npm run test:watch` to keep the connection and re-run tests after code changes.

Tests run against a separate database from `.env.test` (its name must end with `_test`), which is truncated before each test.

### Database performance tests

#### Data generation
There is a script in `db/helpers/generate-tickets.sql` that helps to generate a big amount of rows in `tickets` and `ticket_comments` tables, for the further performance checks. All generated tickets go to a new team `Load test team`.

**Important**: existing rows will be erased during the process.

How to run:
```
npm run db:reset
npm run db:generate-tickets

// reset after analyzis
npm run db:reset
```

#### Query plan analysis
`npm run db:explain` runs a query with `EXPLAIN (ANALYZE, BUFFERS)` and prints a readable report:
what every step of the plan does, which index columns are used, where the time goes, and what to fix.

```bash
npm run db:explain -- "<SQL>"
npm run db:explain -- "<SQL>" --try "<SQL to run before the query>" [--try "<SQL>" ...]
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

```
Comparison — same query; each variant ran 3 times in a transaction and was rolled back
  variant                                                             time    pages  verdict
  as is                                                           0.012 ms       24  ✅
  DROP INDEX tickets_status_created_at_id_idx                       2.4 ms    1,363  ❌ reads all 100,000 rows of tickets
  DROP INDEX tickets_status_created_at_id_idx; CREATE INDEX O…    0.630 ms      225  ❌ status is searched, but created_at, id before it in the index are not
```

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

The thresholds live in `db/helpers/explain/explain.config.ts`. Small tables are not reported on purpose:
on a table with a few rows a `Seq Scan` is the right plan.
