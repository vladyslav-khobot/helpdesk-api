import type { ZodSafeParseResult } from 'zod';
import type * as z from 'zod';

import { addTeamMemberSchema, changeRoleSchema } from './members.schemas.ts';

// change role
type TChangeRoleData = z.infer<typeof changeRoleSchema>;

export const validateChangeRoleData = (data: unknown): ZodSafeParseResult<TChangeRoleData> => {
  return changeRoleSchema.safeParse(data);
};

// add member
type TAddTeamMemberData = z.infer<typeof addTeamMemberSchema>;

export const validateAddTeamMemberData = (data: unknown): ZodSafeParseResult<TAddTeamMemberData> => {
  return addTeamMemberSchema.safeParse(data);
};
