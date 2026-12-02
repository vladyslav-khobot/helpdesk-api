import { afterAll, beforeEach } from 'vitest';

import { pool } from '#db/pool.ts';

beforeEach(async () => {
  await pool.query('TRUNCATE tickets, ticket_comments');
});

afterAll(async () => {
  await pool.end();
});
