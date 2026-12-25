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

interface IModifyUserPayload {
  email: string;
  passwordHash: string;
}

export type {
  IUserRow,
  IUser,
  IModifyUserPayload,
};
