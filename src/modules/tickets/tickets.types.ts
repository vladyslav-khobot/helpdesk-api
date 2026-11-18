import type { TTicketStatus, TCreateTicketData, TUpdateTicketData } from './tickets.validation.ts';

interface ITicketRow {
  id: string;
  title: string;
  description: string;
  status: TTicketStatus;
  created_at: Date;
  updated_at: Date;
}

interface ITicket {
  id: string;
  title: string;
  description: string;
  status: TTicketStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type {
  ITicketRow,
  ITicket,
  TCreateTicketData,
  TUpdateTicketData,
};
