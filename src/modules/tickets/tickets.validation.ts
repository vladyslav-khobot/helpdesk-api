import type { ZodSafeParseResult } from 'zod';
import * as z from 'zod';

import { decodeCursor } from '#shared/cursor.ts';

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

// tickets list
const ticketsListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: ticketStatusSchema.optional(),
  priority: ticketPrioritySchema.optional(),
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
  assignee: z
    .union(
      [z.literal('me'), z.literal('none'), z.uuid()],
      'Assignee can be one of values: "me", "none", user\'s uuid'
    )
    .optional(),
});

const validateTicketsListQuery = (query: unknown) =>
  ticketsListQuerySchema.safeParse(query);

// create ticket
const createTicketSchema = z.object({
  title: z.string('Title is required').trim().min(1),
  description: z.string('Description is required').trim().min(1),
  priority: ticketPrioritySchema.default('medium'),
  assigneeId: z.uuid().nullable().default(null),
}, 'Request must be a valid JSON object.');

type TCreateTicketData = z.infer<typeof createTicketSchema>;

const validateCreateTicketData = (data: unknown): ZodSafeParseResult<TCreateTicketData> => {
  return createTicketSchema.safeParse(data);
};

// update ticket
const updateTicketSchema = createTicketSchema.extend({
  status: ticketStatusSchema,
  priority: ticketPrioritySchema,
  assigneeId: z.uuid().nullable(),
});

type TUpdateTicketData = z.infer<typeof updateTicketSchema>;

const validateUpdateTicketData = (data:unknown): ZodSafeParseResult<TUpdateTicketData> => {
  return updateTicketSchema.safeParse(data);
};

export type { TTicketStatus, TTicketPriority, TCreateTicketData, TUpdateTicketData };
export { validateTicketsListQuery, validateCreateTicketData, validateUpdateTicketData };
