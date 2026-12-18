import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';

import { logger } from '#logger.ts';

const requestIdRegExp = /^[\w-]{1,128}$/;

export const requestLogger: RequestHandler = (req, res, next) => {
  const reqIdRaw = req.get('x-request-id');
  const reqId = reqIdRaw && requestIdRegExp.test(reqIdRaw) ? reqIdRaw : randomUUID();

  res.setHeader('X-Request-Id', reqId);

  req.log = logger.child({ reqId });

  const start = performance.now();
  const path = req.path;

  res.on('finish', () => {
    const isErrorStatus = res.statusCode >= 500;
    req.log[isErrorStatus ? 'error' : 'info'](
      {
        method: req.method,
        path,
        status: res.statusCode,
        durationMs: Math.round((performance.now() - start) * 10) / 10,
        userId: req.currentUser?.id,
      },
      'request completed',
    );
  });

  next();
};
