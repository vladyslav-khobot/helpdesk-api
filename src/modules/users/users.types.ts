import type { ICursor } from '#shared/types.ts';

interface IUserRow {
  id: string;
  email: string;
  created_at: Date;
  updated_at: Date;
}

interface IUser {
  id: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

interface IUserListResponse {
  items: IUser[];
  hasMore: boolean;
}

interface IUserListFilter {
  limit: number;
  cursor?: ICursor;
}

interface IModifyUserPayload {
  email: string;
  passwordHash: string;
}

export type {
  IUserRow,
  IUser,
  IUserListResponse,
  IUserListFilter,
  IModifyUserPayload,
};
