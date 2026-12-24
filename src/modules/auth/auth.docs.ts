import * as z from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';

import { errorResponse, jsonBody, jsonResponse, validationErrorResponse } from '#docs/helpers.ts';
import { userSchema } from '#modules/users/users.schemas.ts';

import { logInSchema } from './auth.schemas.ts';

export const authPaths: ZodOpenApiPathsObject = {
  '/auth/login': {
    post: {
      tags: ['Auth'],
      summary: 'Log in',
      description: 'Creates a session for 7 days and sets it in the HttpOnly `sid` cookie.',
      security: [],
      requestBody: jsonBody(logInSchema, {
        email: 'demo@example.com',
        password: 'demo-password-12345',
      }),
      responses: {
        200: jsonResponse('The user is logged in', z.object({ data: userSchema })),
        400: validationErrorResponse('Invalid request body'),
        401: errorResponse('`INVALID_CREDENTIALS`: wrong email or password'),
      },
    },
  },
  '/auth/logout': {
    post: {
      tags: ['Auth'],
      summary: 'Log out',
      description: 'Removes the current session. Also returns `204` when the user is not logged in.',
      security: [],
      responses: {
        204: { description: 'The user is logged out' },
      },
    },
  },
  '/auth/me': {
    get: {
      tags: ['Auth'],
      summary: 'Get the current user',
      responses: {
        200: jsonResponse('The current user', z.object({ data: userSchema })),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
      },
    },
  },
};
