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

interface ITicket {
  id: string;
  title: string;
  description: string;
  status: TTicketStatus;
  priority: TTicketPriority;
  createdAt: Date;
  updatedAt: Date;
}

export type {
  ITicketRow,
  ITicket,
  TCreateTicketData,
  TUpdateTicketData,
};
