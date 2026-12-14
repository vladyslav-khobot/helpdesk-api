import type { ZodSafeParseResult } from 'zod';
import * as z from 'zod';

const createTeamSchema = z.object({
  name: z.string('Team name is required').trim().min(1).max(100),
}, 'Request must be a valid JSON object.');

type TCreateTeamData = z.infer<typeof createTeamSchema>;

export const validateCreateTeamData = (data: unknown): ZodSafeParseResult<TCreateTeamData> => {
  return createTeamSchema.safeParse(data);
};
