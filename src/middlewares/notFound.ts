import type { RequestHandler } from 'express';

import type { IError } from '#shared/types.ts';

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  } satisfies IError);
};
