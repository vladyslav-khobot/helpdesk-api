import { Pool } from 'pg';

import { config } from '#config.ts';

export const pool = new Pool({
  connectionString: config.databaseURL,
  max: 10,
  connectionTimeoutMillis: 2_000,
  idleTimeoutMillis: 30_000,
});

pool.on('error', err => {
  console.error('Unexpected error on idle database client', err);
});
