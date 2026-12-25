import type { ZodSafeParseResult } from 'zod';
import type * as z from 'zod';

import type { ticketPrioritySchema, ticketStatusSchema } from './tickets.schemas.ts';
import { createTicketSchema, ticketsListQuerySchema, updateTicketSchema } from './tickets.schemas.ts';

type TTicketStatus = z.infer<typeof ticketStatusSchema>;

type TTicketPriority = z.infer<typeof ticketPrioritySchema>;

// tickets list
const validateTicketsListQuery = (query: unknown) =>
  ticketsListQuerySchema.safeParse(query);

// create ticket
type TCreateTicketData = z.infer<typeof createTicketSchema>;

const validateCreateTicketData = (data: unknown): ZodSafeParseResult<TCreateTicketData> => {
  return createTicketSchema.safeParse(data);
};

// update ticket
type TUpdateTicketData = z.infer<typeof updateTicketSchema>;

const validateUpdateTicketData = (data:unknown): ZodSafeParseResult<TUpdateTicketData> => {
  return updateTicketSchema.safeParse(data);
};

export type { TTicketStatus, TTicketPriority, TCreateTicketData, TUpdateTicketData };
export { validateTicketsListQuery, validateCreateTicketData, validateUpdateTicketData };
