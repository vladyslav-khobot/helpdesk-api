import type { IComment, ICommentRow } from './comments.types.ts';

export const adaptCommentFromRow = (row: ICommentRow): IComment => {
  return {
    id: row.id,
    ticketId: row.ticket_id,
    body: row.body,
    author: row.author_id && row.author_email ? { id: row.author_id, email: row.author_email } : null,
    createdAt: row.created_at,
  };
};

export const adaptCommentsFromRows = (rows: ICommentRow[]): IComment[] => {
  return rows.map(row => adaptCommentFromRow(row));
};
