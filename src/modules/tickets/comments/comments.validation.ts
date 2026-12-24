import type { ZodSafeParseResult } from 'zod';
import type * as z from 'zod';

import { createCommentSchema } from './comments.schemas.ts';

type TCreateCommentData = z.infer<typeof createCommentSchema>;

const validateCreateCommentData = (data: unknown): ZodSafeParseResult<TCreateCommentData> => {
  return createCommentSchema.safeParse(data);
};

export type { TCreateCommentData };
export { validateCreateCommentData };
