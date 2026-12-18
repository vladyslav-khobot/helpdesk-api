import type { ErrorRequestHandler } from 'express';

import type { IError } from '#shared/types.ts';

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const internalError: IError = {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    },
  };

  if (typeof err !== 'object' || !err) {
    req.log.error({ err }, 'internal error');
    res.status(500).json(internalError);
    return;
  }

  if ('type' in err && typeof err.type === 'string' && err.type === 'entity.parse.failed') {
    req.log.debug({ err }, 'request body must be a valid JSON object or array');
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
      req.log.debug({ err }, 'request body is too large');
      res.status(err.status).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request body is too large',
        }
      } satisfies IError);
      return;
    }

    if (err.status >= 400 && err.status < 500) {
      req.log.debug({ err }, 'request could not be processed');
      res.status(err.status).json({
        error: {
          code: 'REQUEST_ERROR',
          message: 'Request could not be processed',
        }
      } satisfies IError);
      return;
    }
  }

  req.log.error({ err }, 'unhandled error');
  res.status(500).json(internalError);
};

