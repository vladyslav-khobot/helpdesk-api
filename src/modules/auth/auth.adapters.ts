import type { IAuthUserRow, IAuthUser } from './auth.types.ts';

export const adaptAuthUserFromRow = (row: IAuthUserRow): IAuthUser => {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};
