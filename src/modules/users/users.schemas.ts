import * as z from 'zod';

import { decodeCursor } from '#shared/cursor.ts';
import { emailSchema } from '#shared/schemas.ts';

// user entity
export const userSchema = z.object({
  id: z.uuid(),
  email: emailSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}).meta({ id: 'User' });

// users list
export const userListQuerySchema = z.object({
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

// create user
export const createUserSchema = z.object({
  email: emailSchema,
  password: z
    .string('Password is required.')
    .min(15, 'The minimum password length is 15 symbols.')
    .max(64, 'The maximum password length is 64 symbols.')
  ,
}, 'Request must be a valid JSON object.');

// update user
export const updateUserSchema = createUserSchema.extend({});
