import type { Request } from 'express';
import { Router } from 'express';

import { sendUnauthorized } from '#modules/auth/auth.helpers.ts';
import { sendTeamNotFound } from '#modules/teams/teams.helpers.ts';
import { sendForbidden } from '#shared/helpers.ts';
import type { IValidationError } from '#shared/types.ts';
import { getValidationErrorDetails, validateID } from '#utils/validation.ts';

import { sendTicketNotFound } from '../tickets.helpers.ts';
import { getTicketByID } from '../tickets.repository.ts';
import { sendCommentNotFound } from './comments.helpers.ts';
import { createTicketComment, deleteTicketComment, getTicketComment, getTicketComments } from './comments.repository.ts';
import type { ICommentRequestWithIDParams, ICommentRequestParams } from './comments.types.ts';
import { validateCreateCommentData } from './comments.validation.ts';

const getExistingTicketID = async (teamId: string, ticketId: string): Promise<string> => {
  const { data, error } = validateID(ticketId);
  if (!data || error) {
    return '';
  }

  const ticketID = data.id;
  const ticket = await getTicketByID(teamId, data.id);
  return ticket ? ticketID : '';
};

export const ticketCommentsRouter = Router({ mergeParams: true });

ticketCommentsRouter.get('/', async (req: Request<ICommentRequestParams>, res) => {
  const membershipTeam = req.membershipTeam;
  if (!membershipTeam) {
    sendTeamNotFound(res);
    return;
  }

  const ticketID = await getExistingTicketID(membershipTeam.id, req.params.ticketId);
  if (!ticketID) {
    sendTicketNotFound(res);
    return;
  }

  const data = await getTicketComments(ticketID);
  res.status(200).json({ data });
});

ticketCommentsRouter.post('/', async (req: Request<ICommentRequestParams>, res) => {
  const user = req.currentUser;
  if (!user) {
    sendUnauthorized(res);
    return;
  }

  const membershipTeam = req.membershipTeam;
  if (!membershipTeam) {
    sendTeamNotFound(res);
    return;
  }

  const ticketID = await getExistingTicketID(membershipTeam.id, req.params.ticketId);
  if (!ticketID) {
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

  const newComment = await createTicketComment(ticketID, user.id, data);
  if (!newComment) {
    sendTicketNotFound(res);
    return;
  }

  res
    .status(201)
    .json({ data: newComment });
});

ticketCommentsRouter.delete('/:id', async (req: Request<ICommentRequestWithIDParams>, res) => {
  const user = req.currentUser;
  if (!user) {
    sendUnauthorized(res);
    return;
  }

  const membershipTeam = req.membershipTeam;
  if (!membershipTeam) {
    sendTeamNotFound(res);
    return;
  }

  const ticketID = await getExistingTicketID(membershipTeam.id, req.params.ticketId);
  if (!ticketID) {
    sendTicketNotFound(res);
    return;
  }

  const { data, error } = validateID(req.params.id);
  if (!data || error) {
    sendCommentNotFound(res);
    return;
  }

  const comment = await getTicketComment(ticketID, data.id);
  if (!comment) {
    sendCommentNotFound(res);
    return;
  }

  if (comment.author?.id !== user.id && membershipTeam.role !== 'owner') {
    sendForbidden(res);
    return;
  }

  const isSucceed = await deleteTicketComment(ticketID, data.id);
  if (!isSucceed) {
    sendCommentNotFound(res);
    return;
  }

  res.status(204).end();
});
