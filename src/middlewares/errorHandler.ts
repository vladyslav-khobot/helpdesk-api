import type { ErrorRequestHandler } from 'express';

import type { IError } from '#shared/types.ts';
import { logger } from '#logger.ts';

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  logger.error({ err }, 'unhandled error');

  const internalError: IError = {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    },
  };

  if (typeof err !== 'object' || !err) {
    res.status(500).json(internalError);
    return;
  }

  if ('type' in err && typeof err.type === 'string' && err.type === 'entity.parse.failed') {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must be a valid JSON object or array',
      },
    } satisfies IError);
    return;
  }

  if ('status' in err && typeof err.status === 'number' && Number.isInteger(err.status)) {
    if (err.status === 413) {
      res.status(err.status).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request body is too large',
        }
      } satisfies IError);
      return;
    }

    if (err.status >= 400 && err.status < 500) {
      res.status(err.status).json({
        error: {
          code: 'REQUEST_ERROR',
          message: 'Request could not be processed',
        }
      } satisfies IError);
      return;
    }
  }

  res.status(500).json(internalError);
};

