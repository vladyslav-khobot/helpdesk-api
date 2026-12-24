import { Router } from 'express';

import { pool } from '#db/pool.ts';
import { isShuttingDown } from '#lifecycle.ts';
import { getAppInfo } from '#utils/app.ts';
import { withTimeout } from '#utils/promises.ts';

import type { IReadyResponse } from './health.types.ts';

const READINESS_DB_TIMEOUT_MS = 2_000 as const;

export const healthRouter = Router();

healthRouter.get('/', (_, res) => {
  const appInfo = getAppInfo();
  res.status(200).json({
    status: 'ok',
    service: appInfo.name,
  });
});

healthRouter.get('/ready', async (req, res) => {
  if (isShuttingDown()) {
    res.status(503).json({ status: 'shutting_down' } satisfies IReadyResponse);
    return;
  }

  try {
    await withTimeout(pool.query('SELECT 1'), READINESS_DB_TIMEOUT_MS);
    res
      .status(200)
      .json({
        status: 'ok',
        checks: {
          database: 'ok',
        },
      } satisfies IReadyResponse);
  } catch (err) {
    req.log.warn({ err }, 'readiness check failed');
    res
      .status(503)
      .json({
        status: 'unavailable',
        checks: {
          database: 'error',
        },
      } satisfies IReadyResponse);
  }
});
