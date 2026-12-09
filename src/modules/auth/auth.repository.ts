import { config } from '#config.ts';
import { pool } from '#db/pool.ts';
import type { IUser, IUserRow } from '#modules/users/users.types.ts';
import { adaptUserFromRow } from '#modules/users/users.adapters.ts';

import { adaptAuthUserFromRow } from './auth.adapters.ts';
import type { IAuthUser, IAuthUserRow, ICreateSessionParams } from './auth.types.ts';

export const getUserWithHashByEmail = async (email: string): Promise<IAuthUser | null> => {
  const { rows, rowCount } = await pool.query<IAuthUserRow>(
    `
      SELECT id, email, password_hash, created_at, updated_at
      FROM users
      WHERE email = $1
    `,
    [email],
  );

  return rowCount ? adaptAuthUserFromRow(rows[0]) : null;
};

export const getUserBySessionTokenHash = async (hash: Buffer): Promise<IUser | null> => {
  const { rows } = await pool.query<IUserRow>(
    `
      SELECT u.id, u.email, u.created_at, u.updated_at
      FROM sessions s
      JOIN users u ON s.user_id = u.id
      WHERE s.token_hash = $1 AND s.expires_at > now()
    `,
    [hash],
  );

  return rows.length ? adaptUserFromRow(rows[0]) : null;
};

export const createSession = async ({ userId, tokenHash }: ICreateSessionParams): Promise<Date> => {
  const { rows } = await pool.query<{ expires_at: Date }>(
    `
      INSERT INTO sessions(user_id, token_hash, expires_at)
      VALUES (
        $1, $2, now() + $3 * interval '1 millisecond'
      )
      RETURNING expires_at
    `,
    [userId, tokenHash, config.cookieSessionTtlMs],
  );

  return rows[0].expires_at;
};

export const removeSessionByTokenHash = async (tokenHash: Buffer): Promise<void> => {
  await pool.query(
    `
      DELETE FROM sessions
      WHERE token_hash = $1
    `,
    [tokenHash],
  );
};

export const removeExpiredUserSessions = async (userId: string): Promise<void> => {
  await pool.query(
    `
      DELETE FROM sessions
      WHERE user_id = $1 AND expires_at <= now()
    `,
    [userId],
  );
};
