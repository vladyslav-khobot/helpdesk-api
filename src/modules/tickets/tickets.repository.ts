import { DatabaseError } from 'pg';

import { pool } from '#db/pool.ts';

import type {
  ITicket,
  ITicketsListFilter,
  ITicketListItemRow,
  ITicketRow,
  TCreateTicketData,
  TUpdateTicketData,
  ITicketListResponse,
  ITicketUpdateResult,
} from './tickets.types.ts';
import { adaptTicketFromRow, adaptTicketsFromRows } from './tickets.adapters.ts';

export const getTickets = async ({
  teamId,
  limit,
  cursor,
  status,
  priority,
  assigneeId,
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

  if (assigneeId !== undefined) {
    if (assigneeId === null) {
      conditions.push('assignee_id IS NULL');
    } else {
      values.push(assigneeId);
      conditions.push(`assignee_id = $${values.length}`);
    }
  }

  // extra row to define, whether next page exists
  values.push(limit + 1);

  const where = conditions.length
    ? `WHERE ${conditions.join(' AND ')}`
    : '';

  const { rows } = await pool.query<ITicketListItemRow>(
    `
        SELECT id, team_id, title, description, status, priority, author_id, assignee_id, created_at, updated_at,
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
        SELECT id, team_id, title, description, status, priority, author_id, assignee_id, created_at, updated_at
        FROM tickets
        WHERE team_id = $1 AND id = $2
    `,
    [teamId, ticketId]
  );

  return rows.length ? adaptTicketFromRow(rows[0]) : null;
};

export const createTicket = async (
  teamId: string,
  userId: string,
  { title, description, priority, assigneeId }: TCreateTicketData
): Promise<ITicket | null> => {
  try {
    const { rows } = await pool.query<ITicketRow>(
      `
        INSERT INTO tickets (team_id, title, description, priority, author_id, assignee_id)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, team_id, title, description, status, priority, author_id, assignee_id, created_at, updated_at
    `,
      [teamId, title, description, priority, userId, assigneeId]
    );

    return adaptTicketFromRow(rows[0]);
  } catch (e) {
    if (e instanceof DatabaseError && e.code === '23503' && e.constraint === 'tickets_assignee_id_is_team_member_fkey') {
      return null;
    }

    throw e;
  }
};

export const updateTicket = async (
  teamId: string,
  ticketId: string,
  { title, description, status, priority, assigneeId }: TUpdateTicketData
): Promise<ITicketUpdateResult> => {
  try {
    const { rows } = await pool.query<ITicketRow>(`
        UPDATE tickets
        SET title = $1, description = $2, status = $3, priority = $4, assignee_id = $5, updated_at = now()
        WHERE team_id = $6 AND id = $7
        RETURNING id, team_id, title, description, status, priority, author_id, assignee_id, created_at, updated_at
      `,
      [title, description, status, priority, assigneeId, teamId, ticketId]
    );

    return rows.length
      ? { status: 'success', ticket: adaptTicketFromRow(rows[0]) }
      : { status: 'empty' };
  } catch (e) {
    if (e instanceof DatabaseError && e.code === '23503' && e.constraint === 'tickets_assignee_id_is_team_member_fkey') {
      return { status: 'not_a_member' };
    }

    throw e;
  }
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
