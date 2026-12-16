import { pool } from '#db/pool.ts';

import { withTransaction } from '#db/transaction.ts';

import type { IComment, ICommentRow, TCreateCommentData } from './comments.types.ts';
import { adaptCommentFromRow, adaptCommentsFromRows } from './comments.adapters.ts';

export const getTicketComments = async (ticketId: string): Promise<IComment[]> => {
  const { rows } = await pool.query<ICommentRow>(
      `
      SELECT c.id, c.ticket_id, c.body, c.author_id, u.email as author_email, c.created_at
      FROM ticket_comments c
      LEFT JOIN users u ON u.id = c.author_id
      WHERE c.ticket_id = $1
      ORDER BY c.created_at, c.id
    `,
    [ticketId]
  );

  return adaptCommentsFromRows(rows);
};

export const getTicketComment = async (ticketId: string, commentId: string): Promise<IComment | null> => {
  const { rows } = await pool.query<ICommentRow>(
    `
      SELECT c.id, c.ticket_id, c.body, c.author_id, u.email as author_email, c.created_at
      FROM ticket_comments c
      LEFT JOIN users u ON u.id = c.author_id
      WHERE c.id = $1 AND c.ticket_id = $2
    `,
    [commentId, ticketId]
  );

  return rows.length ? adaptCommentFromRow(rows[0]) : null;
};

export const createTicketComment = async (ticketID: string, userId: string, { body }: TCreateCommentData): Promise<IComment | null> => {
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
        WITH comments AS (
          INSERT INTO ticket_comments (ticket_id, body, author_id)
            VALUES ($1, $2, $3)
            RETURNING id, ticket_id, body, author_id, created_at
        )
        SELECT c.*, u.email as author_email
        FROM comments c
        LEFT JOIN users u ON u.id = c.author_id
      `,
      [ticketID, body, userId],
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
