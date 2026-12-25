import * as z from 'zod';

import { emailSchema } from '#shared/schemas.ts';

import { teamParamsSchema, teamRoleSchema } from '../teams.schemas.ts';

// member entity
export const teamMemberSchema = z.object({
  userId: z.uuid(),
  email: emailSchema,
  role: teamRoleSchema,
  joinedAt: z.iso.datetime(),
}).meta({ id: 'TeamMember' });

// path params
export const memberParamsSchema = teamParamsSchema.extend({
  userId: z.uuid(),
});

// change role
export const changeRoleSchema = z.object({
  role: teamRoleSchema,
}, 'Request must be a valid JSON object.');

// add member
export const addTeamMemberSchema = z.object({
  email: emailSchema,
  role: teamRoleSchema.optional(),
}, 'Request must be a valid JSON object.');
