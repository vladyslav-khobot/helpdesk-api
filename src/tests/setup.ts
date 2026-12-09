import { afterAll, beforeEach } from 'vitest';

import { pool } from '#db/pool.ts';

beforeEach(async () => {
  await pool.query('TRUNCATE tickets, ticket_comments, users, sessions');
});

afterAll(async () => {
  await pool.end();
});
