import type { IUser, IUserRow } from '#modules/users/users.types.ts';

interface IAuthUserRow extends IUserRow {
  password_hash: string;
}

interface IAuthUser extends IUser {
  passwordHash: string;
}

interface ICreateSessionParams {
  userId: string;
  tokenHash: Buffer;
}

export type { IAuthUserRow, IAuthUser, ICreateSessionParams };
