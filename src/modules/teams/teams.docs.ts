import * as z from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';

import { errorResponse, jsonBody, jsonResponse, validationErrorResponse } from '#docs/helpers.ts';

import { createTeamSchema, teamParamsSchema, teamSchema, teamWithUserRoleSchema } from './teams.schemas.ts';

export const teamsPaths: ZodOpenApiPathsObject = {
  '/teams': {
    get: {
      tags: ['Teams'],
      summary: 'Get teams of the current user',
      responses: {
        200: jsonResponse('Teams with the role of the current user', z.object({ data: z.array(teamWithUserRoleSchema) })),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
      },
    },
    post: {
      tags: ['Teams'],
      summary: 'Create a team',
      description: 'The current user becomes the owner of the team.',
      requestBody: jsonBody(createTeamSchema, { name: 'Support team' }),
      responses: {
        201: jsonResponse('The team is created, its URL is in the `Location` header', z.object({ data: teamSchema })),
        400: validationErrorResponse('Invalid request body'),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
      },
    },
  },
  '/teams/{teamId}': {
    get: {
      tags: ['Teams'],
      summary: 'Get a team',
      requestParams: { path: teamParamsSchema },
      responses: {
        200: jsonResponse('The team with the role of the current user', z.object({ data: teamWithUserRoleSchema })),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        404: errorResponse('`TEAM_NOT_FOUND`: no such team, or the user is not its member'),
      },
    },
    delete: {
      tags: ['Teams'],
      summary: 'Delete a team',
      description: 'Only for owners. Deletes all tickets and comments of the team.',
      requestParams: { path: teamParamsSchema },
      responses: {
        204: { description: 'The team is deleted' },
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        403: errorResponse('`FORBIDDEN`: the user is not an owner'),
        404: errorResponse('`TEAM_NOT_FOUND`: no such team, or the user is not its member'),
      },
    },
  },
};
