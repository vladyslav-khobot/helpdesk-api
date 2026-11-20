import type { ZodSafeParseResult } from 'zod';
import * as z from 'zod';

// statuses
const TICKET_STATUSES = ['open', 'in_progress', 'closed'] as const;

const ticketStatusSchema = z.enum(
  TICKET_STATUSES,
  `Status can be one of the values: ${TICKET_STATUSES.join(', ')}`,
);

type TTicketStatus = z.infer<typeof ticketStatusSchema>;

// priorities
const TICKET_PRIORITIES = ['low', 'medium', 'high'] as const;

const ticketPrioritySchema = z.enum(
  TICKET_PRIORITIES,
  `Priority can be one of the values: ${TICKET_PRIORITIES.join(', ')}`,
);

type TTicketPriority = z.infer<typeof ticketPrioritySchema>;

// create ticket
const createTicketSchema = z.object({
  title: z.string('Title is required').trim().min(1),
  description: z.string('Description is required').trim().min(1),
  priority: ticketPrioritySchema.default('medium'),
}, 'Request must be a valid JSON object.');

type TCreateTicketData = z.infer<typeof createTicketSchema>;

const validateTicketData = (data: unknown): ZodSafeParseResult<TCreateTicketData> => {
  return createTicketSchema.safeParse(data);
};

// ticket ID
const ticketIDSchema = z.object({
  id: z.uuid(),
});

const validateTicketID = (id: string) => ticketIDSchema.safeParse({ id });

// update ticket
const updateTicketSchema = createTicketSchema.extend({
  status: ticketStatusSchema,
  priority: ticketPrioritySchema,
});

type TUpdateTicketData = z.infer<typeof updateTicketSchema>;

const validateUpdateTicketData = (data:unknown): ZodSafeParseResult<TUpdateTicketData> => {
  return updateTicketSchema.safeParse(data);
};

export type { TTicketStatus, TTicketPriority, TCreateTicketData, TUpdateTicketData };
export { validateTicketData, validateTicketID, validateUpdateTicketData };
