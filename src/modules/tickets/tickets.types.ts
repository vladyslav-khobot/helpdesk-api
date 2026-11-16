import type { TCreateTicketData } from './tickets.validation.ts';

interface ITicket {
  id: string;
  title: string;
  description: string;
  status: 'open' | 'in_progress' | 'closed';
}

export type {
  ITicket,
  TCreateTicketData,
};
