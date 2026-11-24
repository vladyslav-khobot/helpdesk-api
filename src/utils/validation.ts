import type { ZodError } from 'zod';
import * as z from 'zod';

import type { IValidationErrorDetails } from '#shared/types.ts';

export const getValidationErrorDetails = (error: ZodError): IValidationErrorDetails[] => {
  return error.issues.map(({ path, message }) => ({
    field: path.join('.') || null,
    message,
  }));
};

const idSchema = z.object({
  id: z.uuid('ID is required'),
});

export const validateID = (id: string) =>
  idSchema.safeParse({ id });
