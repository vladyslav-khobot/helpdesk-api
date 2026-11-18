import type { ZodSafeParseResult } from 'zod';
import * as z from 'zod';

const TICKET_STATUSES = ['open', 'in_progress', 'closed'] as const;

const ticketStatusSchema = z.enum(
  TICKET_STATUSES,
  `Status can be one of the values: ${TICKET_STATUSES.join(', ')}`,
);

type TTicketStatus = z.infer<typeof ticketStatusSchema>;

const createTicketSchema = z.object({
  title: z.string('Title is required').trim().min(1),
  description: z.string('Description is required').trim().min(1),
}, 'Request must be a valid JSON object.');

type TCreateTicketData = z.infer<typeof createTicketSchema>;

const validateTicketData = (data: unknown): ZodSafeParseResult<TCreateTicketData> => {
  return createTicketSchema.safeParse(data);
};

const ticketIDSchema = z.object({
  id: z.uuid(),
});

const validateTicketID = (id: string) => ticketIDSchema.safeParse({ id });

const updateTicketSchema = createTicketSchema.extend({
  status: ticketStatusSchema,
});

type TUpdateTicketData = z.infer<typeof updateTicketSchema>;

const validateUpdateTicketData = (data:unknown): ZodSafeParseResult<TUpdateTicketData> => {
  return updateTicketSchema.safeParse(data);
};

export type { TTicketStatus, TCreateTicketData, TUpdateTicketData };
export { validateTicketData, validateTicketID, validateUpdateTicketData };
