import { pool } from '#db/pool.ts';

import type {
  ITicket,
  ITicketListItem,
  ITicketListItemRow,
  ITicketRow,
  TCreateTicketData,
  TUpdateTicketData
} from './tickets.types.ts';
import { adaptTicketFromRow, adaptTicketsFromRows } from './tickets.adapters.ts';

export const getTickets = async (): Promise<ITicketListItem[]> => {
  const { rows } = await pool.query<ITicketListItemRow>(
    `
        SELECT t.id, t.title, t.description, t.status, t.priority, t.created_at, t.updated_at, COUNT(c.id) AS comments_count
        FROM tickets t
        LEFT JOIN ticket_comments c ON t.id = c.ticket_id
        GROUP BY t.id
        ORDER BY t.created_at DESC, t.id DESC
    `,
  );

  return adaptTicketsFromRows(rows);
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
