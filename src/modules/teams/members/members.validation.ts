import type { ZodSafeParseResult } from 'zod';
import * as z from 'zod';

import { emailSchema } from '#shared/validation.ts';

import type { TTeamRole } from '../teams.types.ts';

const TEAM_ROLES: TTeamRole[] = ['member', 'owner'];

const roleSchema = z
  .enum(TEAM_ROLES, `Role can be one of the values: ${TEAM_ROLES.join(', ')}`);

const changeRoleSchema = z.object({
  role: roleSchema,
}, 'Request must be a valid JSON object.');

type TChangeRoleData = z.infer<typeof changeRoleSchema>;

export const validateChangeRoleData = (data: unknown): ZodSafeParseResult<TChangeRoleData> => {
  return changeRoleSchema.safeParse(data);
};

const addTeamMemberSchema = z.object({
  email: emailSchema,
  role: roleSchema.optional(),
}, 'Request must be a valid JSON object.');

type TAddTeamMemberData = z.infer<typeof addTeamMemberSchema>;

export const validateAddTeamMemberData = (data: unknown): ZodSafeParseResult<TAddTeamMemberData> => {
  return addTeamMemberSchema.safeParse(data);
};
