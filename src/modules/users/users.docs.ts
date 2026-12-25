import * as z from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';

import { errorResponse, jsonBody, jsonResponse, validationErrorResponse } from '#docs/helpers.ts';

import { createUserSchema, userSchema } from './users.schemas.ts';

export const usersPaths: ZodOpenApiPathsObject = {
  '/users': {
    post: {
      tags: ['Users'],
      summary: 'Create a user',
      security: [],
      requestBody: jsonBody(createUserSchema, {
        email: 'new.user@example.com',
        password: 'long-password-12345',
      }),
      responses: {
        201: jsonResponse('The user is created', z.object({ data: userSchema })),
        400: validationErrorResponse('Invalid request body'),
        409: errorResponse('`EMAIL_TAKEN`: the email is already taken'),
      },
    },
  },
};
