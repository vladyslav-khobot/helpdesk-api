import type { ZodSafeParseResult } from 'zod';
import * as z from 'zod';

const createCommentSchema = z.object({
  body: z.string('Comment body is required').trim().min(1),
}, 'Request must be a valid JSON object.');

type TCreateCommentData = z.infer<typeof createCommentSchema>;

const validateCreateCommentData = (data: unknown): ZodSafeParseResult<TCreateCommentData> => {
  return createCommentSchema.safeParse(data);
};

export type { TCreateCommentData };
export { validateCreateCommentData };
