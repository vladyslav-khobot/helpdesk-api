import type { ITicket, ITicketRow } from './tickets.types.ts';

export const adaptTicketFromRow = (row: ITicketRow): ITicket => {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const adaptTicketsFromRows = (rows: ITicketRow[]): ITicket[] => {
  return rows.map(row => adaptTicketFromRow(row));
};
