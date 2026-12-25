import * as z from 'zod';

import { emailSchema } from '#shared/schemas.ts';

import { ticketParamsSchema } from '../tickets.schemas.ts';

// comment entity
export const commentSchema = z.object({
  id: z.uuid(),
  ticketId: z.uuid(),
  body: z.string(),
  author: z
    .object({ id: z.uuid(), email: emailSchema })
    .nullable()
    .meta({ description: '`null` if the author is deleted' }),
  createdAt: z.iso.datetime(),
}).meta({ id: 'TicketComment' });

// path params
export const commentParamsSchema = ticketParamsSchema.extend({
  id: z.uuid(),
});

// create comment
export const createCommentSchema = z.object({
  body: z.string('Comment body is required').trim().min(1),
}, 'Request must be a valid JSON object.');
