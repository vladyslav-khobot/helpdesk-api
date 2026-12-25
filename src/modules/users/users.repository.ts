import { DatabaseError } from 'pg';

import { pool } from '#db/pool.ts';
import { adaptUserFromRow } from '#modules/users/users.adapters.ts';

import type { IModifyUserPayload, IUser, IUserRow } from './users.types.ts';

export const getUserByEmail = async (email: string): Promise<IUser | null> => {
  const { rows } = await pool.query<IUserRow>(
    `
      SELECT id, email, created_at, updated_at
      FROM users
      WHERE email = $1
    `,
    [email],
  );

  return rows.length ? adaptUserFromRow(rows[0]) : null;
};

export const createUser = async ({ email, passwordHash }: IModifyUserPayload): Promise<IUser | null> => {
  try {
    const { rows } = await pool.query<IUserRow>(
      `
      INSERT into users(email, password_hash)
      VALUES ($1, $2)
      RETURNING id, email, created_at, updated_at
    `,
      [email, passwordHash]
    );

    return adaptUserFromRow(rows[0]);
  } catch (e) {
    if (e instanceof DatabaseError && e.code === '23505' && e.constraint === 'users_email_is_unique') {
      return null;
    }

    throw e;
  }
};

export const updateUserPasswordHash = async (id: string, passwordHash: string): Promise<boolean> => {
  const { rowCount } = await pool.query(
    `
      UPDATE users
      SET password_hash = $1, updated_at = now()
      WHERE id = $2
    `,
    [passwordHash, id],
  );

  return !!rowCount;
};
