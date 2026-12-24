import type { ZodSafeParseResult } from 'zod';
import type * as z from 'zod';

import { logInSchema } from './auth.schemas.ts';

type TLogInData = z.infer<typeof logInSchema>;

const validateLogInData = (data: unknown): ZodSafeParseResult<TLogInData> => {
  return logInSchema.safeParse(data);
};

export type { TLogInData };
export { validateLogInData };
