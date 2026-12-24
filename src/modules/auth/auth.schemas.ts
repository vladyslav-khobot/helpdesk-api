import * as z from 'zod';

import { emailSchema } from '#shared/schemas.ts';

export const logInSchema = z.object({
  email: emailSchema,
  password: z
    .string('Password is required.')
    .min(1, 'Password cannot be empty.')
    .max(64, 'The maximum password length is 64 symbols.'),
}, 'User must have valid email and password.');
