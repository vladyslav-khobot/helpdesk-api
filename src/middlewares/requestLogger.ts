import type { RequestHandler } from 'express';

import { logger } from '#logger.ts';

export const requestLogger: RequestHandler = (req, _res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
};
