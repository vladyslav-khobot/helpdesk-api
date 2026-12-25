import { readFile } from 'node:fs/promises';

import { pool } from '#db/pool.ts';
import { withTransaction } from '#db/transaction.ts';

// ids from db/seed.sql
const DEMO_USER_ID = '00000000-0000-7000-8000-000000000001';
const DEMO_TEAM_ID = '00000000-0000-7000-8000-000000000002';

const seed = await readFile(new URL('../seed.sql', import.meta.url), 'utf-8');

try {
  await withTransaction(async client => {
    // remove teams, created by demo user and don't have other owners
    await client.query(
      `
        DELETE FROM teams t
        WHERE t.id = $1
          OR (
            EXISTS (
              SELECT 1 FROM team_members m WHERE m.team_id = t.id AND m.user_id = $2 AND  m.role = 'owner'
            )
            AND NOT EXISTS (
              SELECT 1 FROM team_members m WHERE m.team_id = t.id AND m.user_id <> $2 AND m.role = 'owner'
            )
          )
      `,
      [DEMO_TEAM_ID, DEMO_USER_ID],
    );

    // remove demo user
    await client.query(
      `
        DELETE FROM users
        WHERE id = $1
      `,
      [DEMO_USER_ID]
    );

    await client.query(seed);
  });
} finally {
  await pool.end();
}
