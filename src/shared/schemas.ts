import * as z from 'zod';

export const emailSchema = z
  .string('Email is required.')
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());

export const errorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
}).meta({ id: 'Error' });

export const validationErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z
      .array(z.object({ field: z.string().nullable(), message: z.string() }))
      .optional()
      .meta({ description: 'Only for `VALIDATION_ERROR`. `field` is `null` when the whole body is invalid' }),
  }),
}).meta({ id: 'ValidationError' });
