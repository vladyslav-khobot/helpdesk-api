import { DatabaseError } from 'pg';

import { pool } from '#db/pool.ts';
import { adaptUserFromRow, adaptUsersFromRows } from '#modules/users/users.adapters.ts';

import type { IModifyUserPayload, IUser, IUserListFilter, IUserListResponse, IUserRow } from './users.types.ts';

export const getUsers = async ({ limit, cursor }: IUserListFilter): Promise<IUserListResponse> => {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (cursor) {
    values.push(cursor.createdAt, cursor.id);
    conditions.push(`(created_at, id) < ($${values.length - 1}, $${values.length})`);
  }

  values.push(limit + 1);

  const where = conditions.length
    ? `WHERE ${conditions.join(' AND ')}`
    : '';

  const { rows } = await pool.query<IUserRow>(
    `
      SELECT id, email, created_at, updated_at
      FROM users
      ${where}
      ORDER BY created_at DESC, id DESC
      LIMIT $${values.length}
    `,
    values,
  );

  const hasMore = rows.length > limit;
  return {
    items: adaptUsersFromRows(rows.slice(0, limit)),
    hasMore,
  };
};

export const getUser = async (id: string): Promise<IUser | null> => {
  const { rows } = await pool.query<IUserRow>(
    `
      SELECT id, email, created_at, updated_at
      FROM users
      WHERE id = $1
    `,
    [id],
  );

  return rows.length ? adaptUserFromRow(rows[0]) : null;
};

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

export const updateUser = async (id: string, { email, passwordHash }: IModifyUserPayload): Promise<IUser | null> => {
  try {
    const { rows } = await pool.query<IUserRow>(
      `
        UPDATE users
        SET email = $1, password_hash = $2, updated_at = now()
        WHERE id = $3
        RETURNING id, email, created_at, updated_at
      `,
      [email, passwordHash, id],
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

export const deleteUser = async (id: string): Promise<boolean> => {
  const { rowCount } = await pool.query(
    `
      DELETE FROM users
      WHERE id = $1
    `,
    [id]
  );

  return !!rowCount;
};
