import type { IUserRow, IUser } from './users.types.ts';

export const adaptUserFromRow = (row: IUserRow): IUser => {
  return {
    id: row.id,
    email: row.email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const adaptUsersFromRows = (rows: IUserRow[]): IUser[] => {
  return rows.map(row => adaptUserFromRow(row));
};
