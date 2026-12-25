import type { ZodSafeParseResult } from 'zod';
import type * as z from 'zod';

import { createUserSchema } from './users.schemas.ts';

type TCreateUserData = z.infer<typeof createUserSchema>;

export const validateCreateUserData = (data: unknown): ZodSafeParseResult<TCreateUserData> => {
  return createUserSchema.safeParse(data);
};
