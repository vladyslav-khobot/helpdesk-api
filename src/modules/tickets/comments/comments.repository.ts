import { pool } from '#db/pool.ts';

import { withTransaction } from '#db/transaction.ts';

import type { IComment, ICommentRow, TCreateCommentData } from './comments.types.ts';
import { adaptCommentFromRow, adaptCommentsFromRows } from './comments.adapters.ts';

export const getTicketComments = async (ticketID: string): Promise<IComment[]> => {
  const { rows } = await pool.query<ICommentRow>(
      `
      SELECT id, ticket_id, body, created_at
      FROM ticket_comments
      WHERE ticket_id = $1
      ORDER BY created_at, id
    `,
    [ticketID]
  );

  return adaptCommentsFromRows(rows);
};

export const createTicketComment = async (ticketID: string, { body }: TCreateCommentData): Promise<IComment | null> => {
  return await withTransaction<IComment | null>(async (client) => {
    const { rowCount } = await client.query(
      `
        UPDATE tickets
        SET updated_at = now()
        WHERE id = $1
      `,
      [ticketID]
    );

    // no ticket
    if (!rowCount) {
      return null;
    }

    const { rows } = await client.query<ICommentRow>(
      `
        INSERT INTO ticket_comments (ticket_id, body)
        VALUES ($1, $2)
        RETURNING id, ticket_id, body, created_at
      `,
      [ticketID, body],
    );

    return adaptCommentFromRow(rows[0]);
  });
};

export const deleteTicketComment = async (ticketID: string, commentID: string): Promise<boolean> => {
  const { rowCount } = await pool.query(
    `
      DELETE FROM ticket_comments
      WHERE ticket_id = $1 AND id = $2
    `,
    [ticketID, commentID],
  );

  return !!rowCount;
};
