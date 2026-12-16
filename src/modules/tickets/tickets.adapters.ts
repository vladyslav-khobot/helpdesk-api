import type { ITicket, ITicketListItem, ITicketListItemRow, ITicketRow } from './tickets.types.ts';

export const adaptTicketFromRow = (row: ITicketRow): ITicket => {
  return {
    id: row.id,
    teamId: row.team_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    authorId: row.author_id,
    assigneeId: row.assignee_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const adaptTicketsFromRows = (rows: ITicketListItemRow[]): ITicketListItem[] => {
  return rows.map(row => ({
    id: row.id,
    teamId: row.team_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    commentsCount: Number(row.comments_count),
    authorId: row.author_id,
    assigneeId: row.assignee_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
};
