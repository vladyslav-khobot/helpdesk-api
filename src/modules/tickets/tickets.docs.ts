import * as z from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';

import { errorResponse, jsonBody, jsonResponse, validationErrorResponse } from '#docs/helpers.ts';
import { teamParamsSchema } from '#modules/teams/teams.schemas.ts';

import {
  createTicketSchema,
  ticketListItemSchema,
  ticketParamsSchema,
  ticketSchema,
  ticketsListQuerySchema,
  updateTicketSchema,
} from './tickets.schemas.ts';

export const ticketsPaths: ZodOpenApiPathsObject = {
  '/teams/{teamId}/tickets': {
    get: {
      tags: ['Tickets'],
      summary: 'Get team tickets',
      description: 'New tickets go first. Pass `meta.nextCursor` as `cursor` to get the next page, `null` means the last page.',
      requestParams: { path: teamParamsSchema, query: ticketsListQuerySchema },
      responses: {
        200: jsonResponse('A page of tickets', z.object({
          data: z.array(ticketListItemSchema),
          meta: z.object({ nextCursor: z.string().nullable() }),
        })),
        400: validationErrorResponse('Invalid query parameters'),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        404: errorResponse('`TEAM_NOT_FOUND`: no such team, or the user is not its member'),
      },
    },
    post: {
      tags: ['Tickets'],
      summary: 'Create a ticket',
      description: 'The current user becomes the author. The assignee must be a member of the team.',
      requestParams: { path: teamParamsSchema },
      requestBody: jsonBody(createTicketSchema, {
        title: 'Cannot log in',
        description: 'The page is blank after login',
        priority: 'high',
        assigneeId: null,
      }),
      responses: {
        201: jsonResponse('The ticket is created, its URL is in the `Location` header', z.object({ data: ticketSchema })),
        400: validationErrorResponse('Invalid request body'),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        404: errorResponse('`TEAM_NOT_FOUND`: no such team, or the user is not its member'),
        422: errorResponse('`ASSIGNEE_NOT_MEMBER`: the assignee is not a member of the team'),
      },
    },
  },
  '/teams/{teamId}/tickets/{ticketId}': {
    get: {
      tags: ['Tickets'],
      summary: 'Get a ticket',
      requestParams: { path: ticketParamsSchema },
      responses: {
        200: jsonResponse('The ticket', z.object({ data: ticketSchema })),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        404: errorResponse('`TEAM_NOT_FOUND` or `TICKET_NOT_FOUND`'),
      },
    },
    put: {
      tags: ['Tickets'],
      summary: 'Update a ticket',
      description: 'Replaces all editable fields, so every field is required.',
      requestParams: { path: ticketParamsSchema },
      requestBody: jsonBody(updateTicketSchema, {
        title: 'Cannot log in',
        description: 'The page is blank after login',
        status: 'in_progress',
        priority: 'high',
        assigneeId: null,
      }),
      responses: {
        200: jsonResponse('The ticket is updated', z.object({ data: ticketSchema })),
        400: validationErrorResponse('Invalid request body'),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        404: errorResponse('`TEAM_NOT_FOUND` or `TICKET_NOT_FOUND`'),
        422: errorResponse('`ASSIGNEE_NOT_MEMBER`: the assignee is not a member of the team'),
      },
    },
    delete: {
      tags: ['Tickets'],
      summary: 'Delete a ticket',
      description: 'Only for team owners. Deletes the ticket comments as well.',
      requestParams: { path: ticketParamsSchema },
      responses: {
        204: { description: 'The ticket is deleted' },
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        403: errorResponse('`FORBIDDEN`: the user is not an owner'),
        404: errorResponse('`TEAM_NOT_FOUND` or `TICKET_NOT_FOUND`'),
      },
    },
  },
};
