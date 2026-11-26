import { Router } from 'express';

import type { IValidationError } from '#shared/types.ts';
import { getValidationErrorDetails, validateID } from '#utils/validation.ts';

import { ticketCommentsRouter } from './comments/comments.router.ts';
import { encodeTicketsCursor } from './tickets.cursor.ts';
import { getTickets, getTicketByID, createTicket, updateTicket, deleteTicket } from './tickets.repository.ts';
import { validateTicketsListQuery, validateCreateTicketData, validateUpdateTicketData } from './tickets.validation.ts';
import { sendTicketNotFound } from './tickets.helpers.ts';

export const ticketsRouter = Router();

ticketsRouter.get('/', async (req, res) => {
  const { data, error } = validateTicketsListQuery(req.query);
  if (error) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Query parameters are invalid',
        details: getValidationErrorDetails(error),
      },
    } satisfies IValidationError);
    return;
  }

  const { items, hasMore } = await getTickets(data);
  const last = items.at(-1);
  const nextCursor = hasMore && last
    ? encodeTicketsCursor(last.createdAt, last.id)
    : null;

  res.status(200).json({ data: items, meta: { nextCursor } });
});

ticketsRouter.get('/:id', async (req, res) => {
  const { data, error } = validateID(req.params.id);
  if (!data || error) {
    sendTicketNotFound(res);
    return;
  }

  const ticket = await getTicketByID(data.id);
  if (!ticket) {
    sendTicketNotFound(res);
    return;
  }

  res.status(200).json({ data: ticket });
});

ticketsRouter.post('/', async (req, res) => {
  const { data, error } = validateCreateTicketData(req.body);
  if (error) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request body is invalid',
        details: getValidationErrorDetails(error),
      },
    } satisfies IValidationError);
    return;
  }

  const newTicket = await createTicket(data);

  res
    .status(201)
    .location(`/tickets/${newTicket.id}`)
    .json({ data: newTicket });
});

ticketsRouter.put('/:id', async (req, res) => {
  const idValidationResult = validateID(req.params.id);
  if (!idValidationResult.data || idValidationResult.error) {
    sendTicketNotFound(res);
    return;
  }

  const id = idValidationResult.data.id;

  const { data, error } = validateUpdateTicketData(req.body);
  if (error) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request body is invalid',
        details: getValidationErrorDetails(error),
      },
    } satisfies IValidationError);
    return;
  }

  const ticket = await updateTicket(id, data);
  if (!ticket) {
    sendTicketNotFound(res);
    return;
  }

  res
    .status(200)
    .json({ data: ticket });
});

ticketsRouter.delete('/:id', async (req, res) => {
  const idValidationResult = validateID(req.params.id);
  if (!idValidationResult.data || idValidationResult.error) {
    sendTicketNotFound(res);
    return;
  }

  const id = idValidationResult.data.id;

  const isSucceed = await deleteTicket(id);
  if (!isSucceed) {
    sendTicketNotFound(res);
    return;
  }

  res.status(204).end();
});

ticketsRouter.use('/:ticketID/comments', ticketCommentsRouter);
