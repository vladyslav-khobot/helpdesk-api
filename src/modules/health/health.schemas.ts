import * as z from 'zod';

export const healthSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
}).meta({ id: 'Health' });

export const readinessSchema = z.object({
  status: z.enum(['ok', 'unavailable', 'shutting_down']),
  checks: z.object({ database: z.enum(['ok', 'error']) }).optional(),
}).meta({ id: 'Readiness' });
