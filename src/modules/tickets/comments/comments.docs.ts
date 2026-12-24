import * as z from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';

import { errorResponse, jsonBody, jsonResponse, validationErrorResponse } from '#docs/helpers.ts';

import { ticketParamsSchema } from '../tickets.schemas.ts';
import { commentParamsSchema, commentSchema, createCommentSchema } from './comments.schemas.ts';

export const commentsPaths: ZodOpenApiPathsObject = {
  '/teams/{teamId}/tickets/{ticketId}/comments': {
    get: {
      tags: ['Ticket comments'],
      summary: 'Get ticket comments',
      requestParams: { path: ticketParamsSchema },
      responses: {
        200: jsonResponse('Comments of the ticket', z.object({ data: z.array(commentSchema) })),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        404: errorResponse('`TEAM_NOT_FOUND` or `TICKET_NOT_FOUND`'),
      },
    },
    post: {
      tags: ['Ticket comments'],
      summary: 'Create a ticket comment',
      description: 'The current user becomes the author.',
      requestParams: { path: ticketParamsSchema },
      requestBody: jsonBody(createCommentSchema, { body: 'Fixed in the last release' }),
      responses: {
        201: jsonResponse('The comment is created', z.object({ data: commentSchema })),
        400: validationErrorResponse('Invalid request body'),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        404: errorResponse('`TEAM_NOT_FOUND` or `TICKET_NOT_FOUND`'),
      },
    },
  },
  '/teams/{teamId}/tickets/{ticketId}/comments/{id}': {
    delete: {
      tags: ['Ticket comments'],
      summary: 'Delete a ticket comment',
      description: 'Only for the comment author and team owners.',
      requestParams: { path: commentParamsSchema },
      responses: {
        204: { description: 'The comment is deleted' },
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        403: errorResponse('`FORBIDDEN`: the user is neither the author nor an owner'),
        404: errorResponse('`TEAM_NOT_FOUND`, `TICKET_NOT_FOUND` or `TICKET_COMMENT_NOT_FOUND`'),
      },
    },
  },
};
