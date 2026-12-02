import { pool } from '#db/pool.ts';
import type { ITicket, ITicketRow } from '#modules/tickets/tickets.types.ts';
import { adaptTicketFromRow } from '#modules/tickets/tickets.adapters.ts';
import type { ICommentRow } from '#modules/tickets/comments/comments.types.ts';
import { adaptCommentFromRow } from '#modules/tickets/comments/comments.adapters.ts';

type TTicketOverrides = Partial<Omit<ITicket, 'createdAt'>> & {
  createdAt?: Date | string;
};

export const createTicket = async (overrides: TTicketOverrides = {}) => {
  const { rows } = await pool.query<ITicketRow>(
    `
      INSERT INTO tickets (id, title, description, status, priority, created_at, updated_at)
      VALUES (coalesce($1, uuidv7()), $2, $3, $4, $5, coalesce($6, now()), coalesce($7, now()))
      RETURNING id, title, description, status, priority, created_at, updated_at
    `,
    [
      overrides.id ?? null,
      overrides.title ?? 'New ticket',
      overrides.description ?? 'Test new ticket',
      overrides.status ?? 'open',
      overrides.priority ?? 'medium',
      overrides.createdAt ?? null,
      overrides.updatedAt ?? null,
    ]
  );

  return adaptTicketFromRow(rows[0]);
};

export const createComment = async (ticketID: string, body: string) => {
  const { rows } = await pool.query<ICommentRow>(
    `
      INSERT INTO ticket_comments (ticket_id, body)
      VALUES ($1, $2)
      RETURNING id, ticket_id, body, created_at
    `,
    [ticketID, body]
  );

  return adaptCommentFromRow(rows[0]);
};
