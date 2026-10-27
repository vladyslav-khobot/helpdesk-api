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

### Development
You can use the `npm run check-types` script to check your changes for the TypeScript errors.

#### Environment variables
- APP_NAME: your app name
- APP_ENV: current execution environment (`development`, `rc`, `prod`)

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
      "status": "string" // open | in_progress | closed
    }
  ]
}
```

Testing: `curl -i http://127.0.0.1:3000/tickets`

#### 3. Ticket
Method: `GET`

URL: `{{HOST_NAME}}/tickets/:id` (f.e. `http://127.0.0.1:3000/tickets/1`)

Response: 200, `JSON`

Example:
```
{
  "data": {
    "id": "string",
    "title": "string",
    "description": "string",
    "status": "string" // open | in_progress | closed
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

Testing: `curl -i http://127.0.0.1:3000/tickets/1`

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
