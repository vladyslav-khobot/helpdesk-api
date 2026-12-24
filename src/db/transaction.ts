import type { PoolClient } from 'pg';

import { logger } from '#logger.ts';

import { pool } from './pool.ts';

const onClientError = (err: Error) => {
  logger.error({ err }, 'unexpected error on database client');
};

export const withTransaction = async <T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> => {
  const client = await pool.connect();
  client.on('error', onClientError);

  try {
    await client.query('BEGIN');

    const result = await callback(client);
    await client.query('COMMIT');

    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (err) {
      logger.error({ err }, 'transaction rollback error');
    }
    throw error;
  } finally {
    client.off('error', onClientError);
    client.release();
  }
};
