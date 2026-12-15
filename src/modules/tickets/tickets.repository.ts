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
  teamId,
  limit,
  cursor,
  status,
  priority,
}: ITicketsListFilter): Promise<ITicketListResponse> => {
  const conditions: string[] = [];
  const values: unknown[] = [];

  // team
  values.push(teamId);
  conditions.push(`team_id = $${values.length}`);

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
        SELECT id, team_id, title, description, status, priority, created_at, updated_at,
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

export const getTicketByID = async (teamId: string, ticketId: string): Promise<ITicket | null> => {
  const { rows } = await pool.query<ITicketRow>(
    `
        SELECT id, team_id, title, description, status, priority, created_at, updated_at
        FROM tickets
        WHERE team_id = $1 AND id = $2
    `,
    [teamId, ticketId]
  );

  return rows.length ? adaptTicketFromRow(rows[0]) : null;
};

export const createTicket = async (teamId: string, { title, description, priority }: TCreateTicketData): Promise<ITicket> => {
  const { rows } = await pool.query<ITicketRow>(
    `
        INSERT INTO tickets (team_id, title, description, priority)
        VALUES ($1, $2, $3, $4)
        RETURNING id, team_id, title, description, status, priority, created_at, updated_at
    `,
    [teamId, title, description, priority]
  );

  return adaptTicketFromRow(rows[0]);
};

export const updateTicket = async (teamId: string, ticketId: string, { title, description, status, priority }: TUpdateTicketData): Promise<ITicket | null> => {
  const { rows } = await pool.query<ITicketRow>(`
        UPDATE tickets
        SET title = $1, description = $2, status = $3, priority = $4, updated_at = now()
        WHERE team_id = $5 AND id = $6
        RETURNING id, team_id, title, description, status, priority, created_at, updated_at
    `,
    [title, description, status, priority, teamId, ticketId]
  );

  return rows.length ? adaptTicketFromRow(rows[0]) : null;
};

export const deleteTicket = async (teamId: string, ticketId: string): Promise<boolean> => {
  const { rowCount } = await pool.query(
    `
        DELETE FROM tickets
        WHERE team_id = $1 AND id = $2
    `,
    [teamId, ticketId]
  );

  return !!rowCount;
};
