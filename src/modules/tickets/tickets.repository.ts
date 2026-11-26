import { pool } from '#db/pool.ts';

import type {
  ITicket,
  ITicketsListFilter,
  ITicketListItemRow,
  ITicketRow,
  TCreateTicketData,
  TUpdateTicketData,
  ITicketListResponse,
} from './tickets.types.ts';
import { adaptTicketFromRow, adaptTicketsFromRows } from './tickets.adapters.ts';

export const getTickets = async ({
  limit,
  cursor,
  status,
  priority,
}: ITicketsListFilter): Promise<ITicketListResponse> => {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }

  if (priority) {
    values.push(priority);
    conditions.push(`priority = $${values.length}`);
  }

  if (cursor) {
    values.push(cursor.createdAt, cursor.id);
    conditions.push(`(created_at, id) < ($${values.length - 1}, $${values.length})`);
  }

  // extra row to define, whether next page exists
  values.push(limit + 1);

  const where = conditions.length
    ? `WHERE ${conditions.join(' AND ')}`
    : '';

  const { rows } = await pool.query<ITicketListItemRow>(
    `
        SELECT id, title, description, status, priority, created_at, updated_at,
            (SELECT count(*) FROM ticket_comments c WHERE c.ticket_id = t.id) AS comments_count
        FROM tickets t
        ${where}
        ORDER BY created_at DESC, id DESC
        LIMIT $${values.length}
    `,
    values,
  );

  const hasMore = rows.length > limit;
  const items = adaptTicketsFromRows(rows.slice(0, limit));

  return { items, hasMore };
};

export const getTicketByID = async (id: string): Promise<ITicket | null> => {
  const { rows } = await pool.query<ITicketRow>(
    `
        SELECT id, title, description, status, priority, created_at, updated_at
        FROM tickets
        WHERE id = $1
    `,
    [id]
  );

  return rows.length ? adaptTicketFromRow(rows[0]) : null;
};

export const createTicket = async ({ title, description, priority }: TCreateTicketData): Promise<ITicket> => {
  const { rows } = await pool.query<ITicketRow>(
    `
        INSERT INTO tickets (title, description, priority)
        VALUES ($1, $2, $3)
        RETURNING id, title, description, status, priority, created_at, updated_at
    `,
    [title, description, priority]
  );

  return adaptTicketFromRow(rows[0]);
};

export const updateTicket = async (id: string, { title, description, status, priority }: TUpdateTicketData): Promise<ITicket | null> => {
  const { rows } = await pool.query<ITicketRow>(`
        UPDATE tickets
        SET title = $1, description = $2, status = $3, priority = $4, updated_at = now()
        WHERE id = $5
        RETURNING id, title, description, status, priority, created_at, updated_at
    `,
    [title, description, status, priority, id]
  );

  return rows.length ? adaptTicketFromRow(rows[0]) : null;
};

export const deleteTicket = async (id: string): Promise<boolean> => {
  const { rowCount } = await pool.query(
    `
        DELETE FROM tickets
        WHERE id = $1
    `,
    [id]
  );

  return !!rowCount;
};
