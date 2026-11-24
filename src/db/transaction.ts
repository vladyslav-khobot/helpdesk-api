import type { PoolClient } from 'pg';

import { pool } from './pool.ts';

const onClientError = (err: Error) => {
  console.error('Unexpected error on database client', err);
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
      console.error('Transaction rollback error:', err);
    }
    throw error;
  } finally {
    client.off('error', onClientError);
    client.release();
  }
};
