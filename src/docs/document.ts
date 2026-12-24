import { createDocument } from 'zod-openapi';

import { authPaths } from '#modules/auth/auth.docs.ts';

export const openApiDocument = createDocument({
  openapi: '3.1.0',
  info: {
    title: 'Helpdesk API',
    version: '1.0.0',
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
  paths: { ...authPaths },
});
