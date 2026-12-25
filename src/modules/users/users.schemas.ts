import * as z from 'zod';

import { emailSchema } from '#shared/schemas.ts';

// user entity
export const userSchema = z.object({
  id: z.uuid(),
  email: emailSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}).meta({ id: 'User' });

// create user
export const createUserSchema = z.object({
  email: emailSchema,
  password: z
    .string('Password is required.')
    .min(15, 'The minimum password length is 15 symbols.')
    .max(64, 'The maximum password length is 64 symbols.')
  ,
}, 'Request must be a valid JSON object.');
