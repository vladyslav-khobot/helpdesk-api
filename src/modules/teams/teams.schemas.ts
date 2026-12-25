import * as z from 'zod';

import type { TTeamRole } from './teams.types.ts';

// roles
const TEAM_ROLES: TTeamRole[] = ['member', 'owner'];

export const teamRoleSchema = z
  .enum(TEAM_ROLES, `Role can be one of the values: ${TEAM_ROLES.join(', ')}`);

// team entity
const teamFields = {
  id: z.uuid(),
  name: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
};

export const teamSchema = z.object(teamFields).meta({ id: 'Team' });

export const teamWithUserRoleSchema = z.object({
  ...teamFields,
  role: teamRoleSchema.meta({ description: 'Role of the current user in the team' }),
}).meta({ id: 'TeamWithUserRole' });

// path params, the example is the demo team from db/seed.sql
export const teamParamsSchema = z.object({
  teamId: z.uuid().meta({ param: { example: '00000000-0000-7000-8000-000000000002' } }),
});

// create team
export const createTeamSchema = z.object({
  name: z.string('Team name is required').trim().min(1).max(100),
}, 'Request must be a valid JSON object.');
