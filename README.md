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
