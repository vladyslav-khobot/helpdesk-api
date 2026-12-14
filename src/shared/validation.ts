import * as z from 'zod';

export const emailSchema = z
  .string('Email is required.')
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());
