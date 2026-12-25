import type { ZodSafeParseResult } from 'zod';
import type * as z from 'zod';

import { createTeamSchema } from './teams.schemas.ts';

type TCreateTeamData = z.infer<typeof createTeamSchema>;

export const validateCreateTeamData = (data: unknown): ZodSafeParseResult<TCreateTeamData> => {
  return createTeamSchema.safeParse(data);
};
