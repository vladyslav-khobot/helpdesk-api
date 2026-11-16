import { randomUUID } from 'node:crypto';

import type { TCreateTicketData, ITicket } from './tickets.types.ts';

const tickets: ITicket[] = [
  {
    id: '1',
    title: 'Sign up error',
    description: 'User cannot be signed up',
    status: 'open',
  },
  {
    id: '2',
    title: 'App crashing',
    description: 'Android app crashing',
    status: 'in_progress',
  },
];

export const getTickets = (): ITicket[] => tickets;

export const getTicketByID = (id: string): ITicket | null => {
  return tickets.find((item) => item.id === id) || null;
};

export const addTicket = (data: TCreateTicketData): ITicket => {
  const newTicket: ITicket = {
    id: randomUUID(),
    title: data.title,
    description: data.description,
    status: 'open',
  };

  tickets.push(newTicket);
  return newTicket;
};
