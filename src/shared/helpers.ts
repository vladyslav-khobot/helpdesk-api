import type { Response } from 'express';
import type { ZodError } from 'zod';

import type { IError, IValidationError } from '#shared/types.ts';
import { getValidationErrorDetails } from '#utils/validation.ts';

export const sendValidationError = (res: Response, error: ZodError) => {
  res.status(400).json({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Request body is invalid.',
      details: getValidationErrorDetails(error),
    },
  } satisfies IValidationError);
};

export const sendForbidden = (res: Response) => {
  res.status(403).json({
    error: {
      code: 'FORBIDDEN',
      message: 'Operation is forbidden.',
    },
  } satisfies IError);
};
