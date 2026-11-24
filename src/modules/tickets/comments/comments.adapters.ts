import type { IComment, ICommentRow } from './comments.types.ts';

export const adaptCommentFromRow = (row: ICommentRow): IComment => {
  return {
    id: row.id,
    ticketId: row.ticket_id,
    body: row.body,
    createdAt: row.created_at,
  };
};

export const adaptCommentsFromRows = (rows: ICommentRow[]): IComment[] => {
  return rows.map(row => adaptCommentFromRow(row));
};
