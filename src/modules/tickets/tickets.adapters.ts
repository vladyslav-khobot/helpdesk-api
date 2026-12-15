import type { ITicket, ITicketListItem, ITicketListItemRow, ITicketRow } from './tickets.types.ts';

export const adaptTicketFromRow = (row: ITicketRow): ITicket => {
  return {
    id: row.id,
    teamId: row.team_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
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
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
};
