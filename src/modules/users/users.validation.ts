import type { ZodSafeParseResult } from 'zod';
import * as z from 'zod';

import { decodeCursor } from '#shared/cursor.ts';

// users list
const userListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z
    .string()
    .transform((value, ctx) => {
      const cursor = decodeCursor(value);
      if (!cursor) {
        ctx.issues.push({ code: 'custom', message: 'Cursor is invalid', input: value });
        return z.NEVER;
      }

      return cursor;
    })
    .optional(),
});

const validateUserListQuery = (data: unknown) => {
  return userListQuerySchema.safeParse(data);
};

// create user
const createUserSchema = z.object({
  email: z.string('Email is required.').trim().toLowerCase().max(254).pipe(z.email()),
  password: z
    .string('Password is required.')
    .min(15, 'The minimum password length is 15 symbols.')
    .max(64, 'The maximum password length is 64 symbols.')
  ,
}, 'Request must be a valid JSON object.');

type TCreateUserData = z.infer<typeof createUserSchema>;

const validateCreateUserData = (data: unknown): ZodSafeParseResult<TCreateUserData> => {
  return createUserSchema.safeParse(data);
};

// update user
const updateUserSchema = createUserSchema.extend({});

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
