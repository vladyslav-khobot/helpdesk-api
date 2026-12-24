import * as z from 'zod';
import type { ZodOpenApiPathsObject } from 'zod-openapi';

import { errorResponse, jsonBody, jsonResponse, validationErrorResponse } from '#docs/helpers.ts';

import { teamParamsSchema } from '../teams.schemas.ts';
import { addTeamMemberSchema, changeRoleSchema, memberParamsSchema, teamMemberSchema } from './members.schemas.ts';

export const membersPaths: ZodOpenApiPathsObject = {
  '/teams/{teamId}/members': {
    get: {
      tags: ['Team members'],
      summary: 'Get team members',
      requestParams: { path: teamParamsSchema },
      responses: {
        200: jsonResponse('Members of the team', z.object({ data: z.array(teamMemberSchema) })),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        404: errorResponse('`TEAM_NOT_FOUND`: no such team, or the user is not its member'),
      },
    },
    post: {
      tags: ['Team members'],
      summary: 'Add a team member',
      description: 'Only for owners. The user must be already registered. The default role is `member`.',
      requestParams: { path: teamParamsSchema },
      requestBody: jsonBody(addTeamMemberSchema, { email: 'new.user@example.com', role: 'member' }),
      responses: {
        201: jsonResponse('The member is added', z.object({ data: teamMemberSchema })),
        400: validationErrorResponse('Invalid request body'),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        403: errorResponse('`FORBIDDEN`: the user is not an owner'),
        404: errorResponse('`TEAM_NOT_FOUND` or `USER_NOT_FOUND`: no user with this email'),
        409: errorResponse('`ALREADY_MEMBER`: the user is already in the team'),
      },
    },
  },
  '/teams/{teamId}/members/{userId}': {
    patch: {
      tags: ['Team members'],
      summary: 'Change a member role',
      description: 'Only for owners.',
      requestParams: { path: memberParamsSchema },
      requestBody: jsonBody(changeRoleSchema, { role: 'owner' }),
      responses: {
        200: jsonResponse('The role is changed', z.object({ data: teamMemberSchema })),
        400: validationErrorResponse('Invalid request body'),
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        403: errorResponse('`FORBIDDEN`: the user is not an owner'),
        404: errorResponse('`TEAM_NOT_FOUND` or `MEMBER_NOT_FOUND`'),
        409: errorResponse('`LAST_OWNER`: a team must have at least one owner'),
      },
    },
    delete: {
      tags: ['Team members'],
      summary: 'Remove a team member',
      description: 'Owners can remove anyone, other members can only leave the team themselves.',
      requestParams: { path: memberParamsSchema },
      responses: {
        204: { description: 'The member is removed' },
        401: errorResponse('`UNAUTHORIZED`: the user is not logged in'),
        403: errorResponse('`FORBIDDEN`: only owners can remove other members'),
        404: errorResponse('`TEAM_NOT_FOUND` or `MEMBER_NOT_FOUND`'),
        409: errorResponse('`LAST_OWNER`: a team must have at least one owner'),
      },
    },
  },
};
