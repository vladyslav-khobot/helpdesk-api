import { pool } from '#db/pool.ts';

import { app } from './app.ts';
import { config } from './config.ts';
import { logger } from './logger.ts';
import { getAppInfo } from './utils/app.ts';

const { nodeVersion, pid } = getAppInfo();
logger.info({ nodeVersion, pid }, 'application starting');

// database connection check
await pool.query('SELECT 1');

app.listen(config.port, config.host, err => {
  if (err) {
    logger.fatal({ err }, 'server failed to start');
    process.exit(1);
  }

  logger.info({ host: config.host, port: config.port }, 'server listening');
});
