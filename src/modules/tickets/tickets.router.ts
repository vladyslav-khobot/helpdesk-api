import { Router } from 'express';

import type { IError } from '#shared/types.ts';

import { addTicket, getTicketByID, getTickets } from './tickets.store.ts';
import { validateTicketData } from './tickets.validation.ts';

export const ticketsRouter = Router();

ticketsRouter.get('/', (_, res) => {
  res.status(200).json({ data: getTickets() });
});

ticketsRouter.get('/:id', (req, res) => {
  const ticket = getTicketByID(req.params.id);
  if (!ticket) {
    res.status(404).json({
      error: {
        code: 'TICKET_NOT_FOUND',
        message: 'Ticket not found',
      },
    } satisfies IError);

    return;
  }

  res.status(200).json({ data: ticket });
});

ticketsRouter.post('/', (req, res) => {
  const ticketData: unknown = req.body;
  const validData = validateTicketData(ticketData);
  if (!validData) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Title and description must be non-empty strings',
      },
    } satisfies IError);
    return;
  }

  const newTicket = addTicket(validData);

  res
    .status(201)
    .location(`/tickets/${newTicket.id}`)
    .json({ data: newTicket });
});
