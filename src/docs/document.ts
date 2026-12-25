import { createDocument } from 'zod-openapi';

import { authPaths } from '#modules/auth/auth.docs.ts';
import { healthPaths } from '#modules/health/health.docs.ts';
import { membersPaths } from '#modules/teams/members/members.docs.ts';
import { teamsPaths } from '#modules/teams/teams.docs.ts';
import { commentsPaths } from '#modules/tickets/comments/comments.docs.ts';
import { ticketsPaths } from '#modules/tickets/tickets.docs.ts';
import { usersPaths } from '#modules/users/users.docs.ts';

export const openApiDocument = createDocument({
  openapi: '3.1.0',
  info: {
    title: 'Helpdesk API',
    version: '1.0.0',
    description: [
      'Backend API for a team support platform.',
      'To try it, run `POST /auth/login` with the example body: the browser keeps the session cookie for the next requests.',
      'Any endpoint with a body can also return `400 INVALID_JSON` and `413 PAYLOAD_TOO_LARGE`, any endpoint can return `500 INTERNAL_ERROR`.',
    ].join('\n\n'),
  },
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'sid',
      },
    },
  },
  security: [{
    cookieAuth: [],
  }],
  paths: {
    ...authPaths,
    ...usersPaths,
    ...teamsPaths,
    ...membersPaths,
    ...ticketsPaths,
    ...commentsPaths,
    ...healthPaths,
  },
}, {
  // `format` is enough for docs. With `pattern` Swagger UI shows random strings as examples
  override: ({ jsonSchema }) => {
    if (jsonSchema.format) {
      delete jsonSchema.pattern;
    }
  },
});
