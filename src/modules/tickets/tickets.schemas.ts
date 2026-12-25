import * as z from 'zod';

import { teamParamsSchema } from '#modules/teams/teams.schemas.ts';
import { decodeCursor } from '#shared/cursor.ts';

// statuses
const TICKET_STATUSES = ['open', 'in_progress', 'closed'] as const;

export const ticketStatusSchema = z.enum(
  TICKET_STATUSES,
  `Status can be one of the values: ${TICKET_STATUSES.join(', ')}`,
);

// priorities
const TICKET_PRIORITIES = ['low', 'medium', 'high'] as const;

export const ticketPrioritySchema = z.enum(
  TICKET_PRIORITIES,
  `Priority can be one of the values: ${TICKET_PRIORITIES.join(', ')}`,
);

// ticket entity
const ticketFields = {
  id: z.uuid(),
  teamId: z.uuid(),
  title: z.string(),
  description: z.string(),
  status: ticketStatusSchema,
  priority: ticketPrioritySchema,
  authorId: z.uuid().nullable().meta({ description: '`null` if the author is deleted' }),
  assigneeId: z.uuid().nullable().meta({ description: '`null` if nobody is assigned' }),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
};

export const ticketSchema = z.object(ticketFields).meta({ id: 'Ticket' });

export const ticketListItemSchema = z.object({
  ...ticketFields,
  commentsCount: z.int().min(0).meta({ examples: [2] }),
}).meta({ id: 'TicketListItem' });

// path params
export const ticketParamsSchema = teamParamsSchema.extend({
  ticketId: z.uuid(),
});

// tickets list
export const ticketsListQuerySchema = z.object({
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
    .optional()
    .meta({ description: '`meta.nextCursor` from the previous page' }),
  assignee: z
    .union(
      [z.literal('me'), z.literal('none'), z.uuid()],
      'Assignee can be one of values: "me", "none", user\'s uuid'
    )
    .optional()
    .meta({ description: '`me`, `none` (nobody is assigned) or a user id' }),
});

// create ticket
export const createTicketSchema = z.object({
  title: z.string('Title is required').trim().min(1),
  description: z.string('Description is required').trim().min(1),
  priority: ticketPrioritySchema.default('medium'),
  assigneeId: z.uuid().nullable().default(null),
}, 'Request must be a valid JSON object.');

// update ticket
export const updateTicketSchema = createTicketSchema.extend({
  status: ticketStatusSchema,
  priority: ticketPrioritySchema,
  assigneeId: z.uuid().nullable(),
});
