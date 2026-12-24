import { Pool } from 'pg';

import { config } from '#config.ts';
import { logger } from '#logger.ts';

export const pool = new Pool({
  connectionString: config.databaseURL,
  max: 10,
  connectionTimeoutMillis: 10_000,
  idleTimeoutMillis: 30_000,
});

pool.on('error', err => {
  logger.error({ err }, 'unexpected error on idle database client');
});
