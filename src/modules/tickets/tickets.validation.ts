import type { ZodSafeParseResult } from 'zod';
import * as z from 'zod';

const ticketSchema = z.object({
  title: z.string('Title is required').trim().min(1),
  description: z.string('Description is required').trim().min(1),
}, 'Request must be a valid JSON object.');

type TCreateTicketData = z.infer<typeof ticketSchema>;

const validateTicketData = (data: unknown): ZodSafeParseResult<TCreateTicketData> => {
  return ticketSchema.safeParse(data);
};

export type { TCreateTicketData };
export { validateTicketData };
