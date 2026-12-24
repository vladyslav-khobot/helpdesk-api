import type { ZodSafeParseResult } from 'zod';
import type * as z from 'zod';

import { userListQuerySchema, createUserSchema, updateUserSchema } from './users.schemas.ts';

// users list
const validateUserListQuery = (data: unknown) => {
  return userListQuerySchema.safeParse(data);
};

// create user
type TCreateUserData = z.infer<typeof createUserSchema>;

const validateCreateUserData = (data: unknown): ZodSafeParseResult<TCreateUserData> => {
  return createUserSchema.safeParse(data);
};

// update user
type TUpdateUserData = z.infer<typeof updateUserSchema>;

const validateUpdateUserData = (data: unknown): ZodSafeParseResult<TUpdateUserData> => {
  return updateUserSchema.safeParse(data);
};

export type { TCreateUserData, TUpdateUserData };
export {
  validateUserListQuery,
  validateCreateUserData,
  validateUpdateUserData,
};
