import { pool } from '#db/pool.ts';

import type { ITicket, ITicketRow, TCreateTicketData, TUpdateTicketData } from './tickets.types.ts';
import { adaptTicketFromRow, adaptTicketsFromRows } from './tickets.adapters.ts';

export const getTickets = async (): Promise<ITicket[]> => {
  const { rows } = await pool.query<ITicketRow>(
    `
        SELECT id, title, description, status, created_at, updated_at
        FROM tickets
        ORDER BY created_at DESC, id DESC
    `,
  );

  return adaptTicketsFromRows(rows);
};

export const getTicketByID = async (id: string): Promise<ITicket | null> => {
  const { rows } = await pool.query<ITicketRow>(
    `
        SELECT id, title, description, status, created_at, updated_at
        FROM tickets
        WHERE id = $1
    `,
    [id]
  );

  return rows.length ? adaptTicketFromRow(rows[0]) : null;
};

export const createTicket = async ({ title, description }: TCreateTicketData): Promise<ITicket> => {
  const { rows } = await pool.query<ITicketRow>(
    `
        INSERT INTO tickets (title, description)
        VALUES ($1, $2)
        RETURNING id, title, description, status, created_at, updated_at
    `,
    [title, description]
  );

  return adaptTicketFromRow(rows[0]);
};

export const updateTicket = async (id: string, { title, description, status }: TUpdateTicketData): Promise<ITicket | null> => {
  const { rows } = await pool.query<ITicketRow>(`
        UPDATE tickets
        SET title = $1, description = $2, status = $3, updated_at = now()
        WHERE id = $4
        RETURNING id, title, description, status, created_at, updated_at
    `,
    [title, description, status, id]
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
