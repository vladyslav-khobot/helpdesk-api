import type { Response } from 'express';

import type { IError } from '#shared/types.ts';

export const sendUserNotFound = (res: Response) => {
  res.status(404).json({
    error: {
      code: 'USER_NOT_FOUND',
      message: 'User not found',
    },
  } satisfies IError);
};
