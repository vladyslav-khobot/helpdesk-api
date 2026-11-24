import type { Request } from 'express';
import { Router } from 'express';

import { sendTicketNotFound } from '#modules/tickets/tickets.helpers.ts';
import { getTicketByID } from '#modules/tickets/tickets.repository.ts';
import type { IValidationError } from '#shared/types.ts';
import { getValidationErrorDetails, validateID } from '#utils/validation.ts';

import { sendCommentNotFound } from './comments.helpers.ts';
import { createTicketComment, deleteTicketComment, getTicketComments } from './comments.repository.ts';
import type { ICommentDeleteRequestParams, ICommentRequestParams } from './comments.types.ts';
import { validateCreateCommentData } from './comments.validation.ts';

const getExistingTicketID = async (id: string): Promise<string> => {
  const { data, error } = validateID(id);
  if (!data || error) {
    return '';
  }

  const ticketID = data.id;
  const ticket = await getTicketByID(data.id);
  return ticket ? ticketID : '';
};

export const ticketCommentsRouter = Router({ mergeParams: true });

ticketCommentsRouter.get('/', async (req: Request<ICommentRequestParams>, res) => {
  const ticketID = await getExistingTicketID(req.params.ticketID);
  if (!ticketID) {
    sendTicketNotFound(res);
    return;
  }

  const data = await getTicketComments(ticketID);
  res.status(200).json({ data });
});

ticketCommentsRouter.post('/', async (req: Request<ICommentRequestParams>, res) => {
  const { data: ticketIDData, error: ticketIDError } = validateID(req.params.ticketID);
  if (!ticketIDData || ticketIDError) {
    sendTicketNotFound(res);
    return;
  }

  const { data, error } = validateCreateCommentData(req.body);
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

  const ticketID = ticketIDData.id;
  const newComment = await createTicketComment(ticketID, data);
  if (!newComment) {
    sendTicketNotFound(res);
    return;
  }

  res
    .status(201)
    .json({ data: newComment });
});

ticketCommentsRouter.delete('/:id', async (req: Request<ICommentDeleteRequestParams>, res) => {
  const ticketID = await getExistingTicketID(req.params.ticketID);
  if (!ticketID) {
    sendTicketNotFound(res);
    return;
  }

  const { data, error } = validateID(req.params.id);
  if (!data || error) {
    sendCommentNotFound(res);
    return;
  }

  const isSucceed = await deleteTicketComment(ticketID, data.id);
  if (!isSucceed) {
    sendCommentNotFound(res);
    return;
  }

  res.status(204).end();
});
