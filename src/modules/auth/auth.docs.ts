import * as z from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';

import { userSchema } from '#modules/users/users.schemas.ts';
import { errorSchema } from '#shared/schemas.ts';

import { logInSchema } from './auth.schemas.ts';

export const authPaths: ZodOpenApiPathsObject = {
  '/auth/login': {
    post: {
      tags: ['Auth'],
      summary: 'Log in',
      security: [],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: logInSchema,
            example: {
              email: 'demo@example.com',
              password: 'demo-password-12345',
            },
          },
        },
      },
      responses: {
        200: {
          description: 'User is logged in',
          content: {
            'application/json': {
              schema: z.object({ data: userSchema }),
            },
          },
        },
        400: {
          description: 'Invalid request body',
          content: {
            'application/json': {
              schema: errorSchema,
            },
          },
        },
        401: {
          description: 'User is not logged in',
          content: {
            'application/json': {
              schema: errorSchema,
            },
          },
        },
      },
    },
  },
  '/auth/me': {
    get: {
      tags: ['Auth'],
      summary: 'Get the current user',
      responses: {
        200: {
          description: 'User is authorized',
          content: {
            'application/json': {
              schema: z.object({ data: userSchema }),
            },
          },
        },
        401: {
          description: 'User is not authorized',
          content: {
            'application/json': {
              schema: errorSchema,
            },
          },
        },
      },
    },
  },
};
