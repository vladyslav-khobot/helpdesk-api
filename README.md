# Helpdesk-API
## Backend API for a team support platform. Built with TypeScript, Node.js and PostgreSQL.

### Requirements
- Node.js: `v.24.x.x` or higher
- filled `.env` (see `.env.example`)

### Application start
- clone the repository
- install dependencies (`npm i`)
- create `.env` file in the root project folder and fill the variables. See `.env.example` as a sample
- run `npm run start`

---

### Development
- Use the `npm run check-types` script to check your changes for the TypeScript errors.
- Use the `npm run lint` script to check your changes for ESLint errors.
- Use the `npm run lint:fix` script to check your changes for ESLint errors and fix errors automatically (where possible).

#### Environment variables
- APP_NAME: your app name
- APP_ENV: current execution environment (`development`, `rc`, `prod`)
- PORT: port which server will listen to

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
- `npm run db:seed` - fills the `tickets` table with mock rows for testing purposes.
- `npm run db:migrate` - runs the `node-pg-migrate` script in the `db/migrations` folder. The exact command has to be passed manually, for example: `npm run db:migrate -- up`.
- `npm run db:reset` - resets all applied migrations, apply all them again, and if all finished with success - seeds the `tickets` table with test rows.

**Important**: Docker uses credentials that were passed from environment variables when the volume was created for the first time.
If you would like to update one of `POSTGRES_` variables after the docker volume was created - you have to either update them in database manually as well, or remove volumes and recreate the containers.

#### Scripts for database reset
`docker compose down` - removes all containers.
`docker compose down -v` - removes all containers **and all related data, including tables**.

#### First run
For the first application run, you have to call the next scripts to up connection and prefill the `tickets` table:
- `npm run db:up`
- `npm run db:reset` - reset and apply again all migrations, and seeds the `tickets` table with mock data. **DANGER** - removes all existing tickets data!
- `npm run start`

---

### Ticket format

- id: uuid string, example: `f47ac10b-58cc-4372-a567-0e02b2c3d479`;
- title: string;
- description: string;
- status: string, available values: `open | in_progress | closed`;
- priority: string, available values: `low | medium | high`.
- createdAt: date string;
- updatedAt: date string.

### Ticket comment format

- id: uuid string, example: `f47ac10b-58cc-4372-a567-0e02b2c3d479`;
- ticketId: uuid string, example: `f34dc10b-58cc-4372-a567-0e02b2c3d479`;
- body: string;
- createdAt: date string.

---

### API Endpoints

#### 1. Health check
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

#### 2. Tickets list
Method: `GET`

URL: `{{HOST_NAME}}/tickets` (f.e. `http://127.0.0.1:3000/tickets`)

Response: 200, `JSON`

Example:
```
{
  "data": [
    {
      "id": "string",
      "title": "string",
      "description": "string",
      "status": "open",
      "priority": "medium",
      "commentsCount": 3,
      "createdAt": "2026-11-18T11:19:42.562Z",
      "updatedAt": "2026-11-18T11:19:42.562Z"
    }
  ]
}
```

Note: ticket item has aggregated `commentsCount` field. It's returned for the `list` endpoint only.

Testing: `curl -i http://127.0.0.1:3000/tickets`

#### 3. Ticket
Method: `GET`

URL: `{{HOST_NAME}}/tickets/:id` (f.e. `http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b`)

Response: 200, `JSON`

Example:
```
{
  "data": {
    "id": "string",
    "title": "string",
    "description": "string",
    "status": "open",
    "priority": "medium",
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
    "message": "Ticket not found"
  }
}
```

Testing: `curl -i http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b`

#### 4. Create a ticket
Method: `POST`

URL: `{{HOST_NAME}}/tickets` (f.e. `http://127.0.0.1:3000/tickets`)

Body (`JSON`)
A JSON object with fields:
- title (required);
- description (required).
- priority (optional, `medium` by default).

Example:
```
{
  "title": "string",
  "description": "string"
}
```

Response: 201, `JSON`

Example:
```
Headers:
Location: /tickets/<id>

Response:
{
  "data": {
    "id": "string",
    "title": "string",
    "description": "string",
    "status": "open",
    "priority": "medium",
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

Testing:
```
curl -i -X POST http://127.0.0.1:3000/tickets \
  -H 'Content-Type: application/json' \
  -d '{"title":"string","description":"string"}'
```

Notes:
- the new ticket will be available by `/tickets/:id` route;
- body values will be validated and trimmed before the ticket creation;
- if one or more body fields are invalid - request will return `400` status.

#### 5. Update a ticket
Method: `PUT`

URL: `{{HOST_NAME}}/tickets/:id` (f.e. `http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b`)

Body (`JSON`)
A JSON object with fields:
- title (required);
- description (required);
- status (required).

Example:
```
{
  "title": "string",
  "description": "string",
  "status": "open",
  "priority": "medium"
}
```

Response: 200, `JSON`

Example:
```
Response:
{
  "data": {
    "id": "string",
    "title": "string",
    "description": "string",
    "status": "open",
    "priority": "medium",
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
    "message": "Ticket not found"
  }
}
```

Testing:
```
curl -i -X PUT http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b \
  -H 'Content-Type: application/json' \
  -d '{"title":"string","description":"string","status":"string"}'
```

Notes:
- body values will be validated and trimmed before the ticket update;
- if one or more body fields are invalid - request will return `400` status.

#### 6. Delete a ticket
Method: `DELETE`

URL: `{{HOST_NAME}}/tickets/:id` (f.e. `http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b`)

Response: 204, No Content

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TICKET_NOT_FOUND",
    "message": "Ticket not found"
  }
}
```

Testing: 
```
curl -i -X DELETE http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b
```
---
#### 7. Ticket comments
Method: `GET`

URL: `{{HOST_NAME}}/tickets/:id/comments` (f.e. `http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments`)

Response: 200, `JSON`

Example:
```
{
  "data": [
    {
      "id": "string",
      "ticketId": "string",
      "body": "string",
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
    "message": "Ticket not found"
  }
}
```

Testing: `curl -i http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments`

#### 8. Create a ticket comment
Method: `POST`

URL: `{{HOST_NAME}}/tickets/:id/comments` (f.e. `http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments`)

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
    "message": "Ticket not found"
  }
}
```

Testing:
```
curl -i -X POST http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments \
  -H 'Content-Type: application/json' \
  -d '{"body":"string"}'
```

Notes:
- body values will be validated and trimmed before the comment creation;
- if fields are invalid - request will return `400` status.

#### 9. Delete a ticket comment
Method: `DELETE`

URL: `{{HOST_NAME}}/tickets/:id/comments/:commentId` (f.e. `http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments/04f1ee62-4ee5-7b74-8b7a-fbca80babe43`)

Response: 204, No Content

Response: 404, `JSON`

Example:
```
{
  "error": {
    "code": "TICKET_NOT_FOUND",
    "message": "Ticket not found"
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
curl -i -X DELETE http://127.0.0.1:3000/tickets/01a1ee62-4ee5-7b74-8b7a-fbca80babe4b/comments/04f1ee62-4ee5-7b74-8b7a-fbca80babe43
```

---

### Logging and unknown requests processing
Every API call is logged in the next format: `[METHOD] /route`.
For example: `GET /health`.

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
- NOT_FOUND
