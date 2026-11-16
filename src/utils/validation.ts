import type { ZodError } from 'zod';

import type { IValidationErrorDetails } from '#shared/types.ts';

export const getValidationErrorDetails = (error: ZodError): IValidationErrorDetails[] => {
  return error.issues.map(({ path, message }) => ({
    field: path.join('.') || null,
    message,
  }));
};
