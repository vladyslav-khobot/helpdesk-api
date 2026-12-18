import { pino } from 'pino';

import { config } from './config.ts';

export const logger = pino({
  level: config.logLevel,
  base: {
    service: config.appName,
    env: config.appEnv,
  },
  redact: {
    paths: [
      'err.detail',
      '*.password',
      'req.headers.cookie',
      'req.headers.authorization',
    ],
    censor: '[REDACTED]',
  },
});
