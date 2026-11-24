import type { TTicketStatus, TTicketPriority, TCreateTicketData, TUpdateTicketData } from './tickets.validation.ts';

interface ITicketRow {
  id: string;
  title: string;
  description: string;
  status: TTicketStatus;
  priority: TTicketPriority;
  created_at: Date;
  updated_at: Date;
}

interface ITicketListItemRow extends ITicketRow {
  comments_count: string;
}

interface ITicket {
  id: string;
  title: string;
  description: string;
  status: TTicketStatus;
  priority: TTicketPriority;
  createdAt: Date;
  updatedAt: Date;
}

interface ITicketListItem extends ITicket {
  commentsCount: number;
}

export type {
  ITicketRow,
  ITicketListItemRow,
  ITicket,
  ITicketListItem,
  TCreateTicketData,
  TUpdateTicketData,
};
