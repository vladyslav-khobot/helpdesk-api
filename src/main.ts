import { pool } from '#db/pool.ts';

import { app } from './app.ts';
import { config } from './config.ts';
import { logger } from './logger.ts';
import { isShuttingDown, markShuttingDown } from './lifecycle.ts';
import { getAppInfo } from './utils/app.ts';

const { nodeVersion, pid } = getAppInfo();
logger.info({ nodeVersion, pid }, 'application starting');

process.on('unhandledRejection', err => {
  logger.fatal({ err }, 'unhandled rejection');
  process.exit(1);
});

process.on('uncaughtException', err => {
  logger.fatal({ err }, 'uncaught exception');
  process.exit(1);
});

// database connection check
await pool.query('SELECT 1');

const server = app.listen(config.port, config.host, err => {
  if (err) {
    logger.fatal({ err }, 'server failed to start');
    process.exit(1);
  }

  logger.info({ host: config.host, port: config.port }, 'server listening');
});

const shutdown = (signal: NodeJS.Signals) => {
  if (isShuttingDown()) {
    return;
  }

  markShuttingDown();

  logger.info({ signal }, 'shutdown started');

  setTimeout(() => {
    logger.error({ timeoutMs: config.shutdownTimeoutMs }, 'shutdown timed out');
    process.exit(1);
  }, config.shutdownTimeoutMs).unref();

  server.close(async err => {
    if (err) {
      logger.error({ err }, 'http server close failed');
      process.exit(1);
    }

    logger.info({ signal }, 'http server closed');

    await pool.end();
    logger.info('database pool closed');

    logger.info('shutdown complete');
    process.exit(0);
  });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
