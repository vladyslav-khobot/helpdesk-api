import { Router } from 'express';

import { sendUnauthorized } from '#modules/auth/auth.helpers.ts';
import { sendTeamNotFound } from '#modules/teams/teams.helpers.ts';
import type { ITicketsListFilter } from '#modules/tickets/tickets.types.ts';
import { encodeCursor } from '#shared/cursor.ts';
import { sendForbidden } from '#shared/helpers.ts';
import type { IValidationError } from '#shared/types.ts';
import { getValidationErrorDetails, validateID } from '#utils/validation.ts';

import { ticketCommentsRouter } from './comments/comments.router.ts';
import { sendAssigneeNotAMember, sendTicketNotFound } from './tickets.helpers.ts';
import { getTickets, getTicketByID, createTicket, updateTicket, deleteTicket } from './tickets.repository.ts';
import { validateTicketsListQuery, validateCreateTicketData, validateUpdateTicketData } from './tickets.validation.ts';

export const ticketsRouter = Router({ mergeParams: true });

ticketsRouter.get('/', async (req, res) => {
  const user = req.currentUser;
  if (!user) {
    sendUnauthorized(res);
    return;
  }

  const team = req.membershipTeam;
  if (!team) {
    sendTeamNotFound(res);
    return;
  }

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

  const { assignee, ...restData } = data;
  const queries: ITicketsListFilter = { teamId: team.id, ...restData };

  if (assignee) {
    if (assignee === 'none') {
      queries.assigneeId = null;
    } else if (assignee === 'me') {
      queries.assigneeId = user.id;
    } else {
      queries.assigneeId = assignee;
    }
  }

  const { items, hasMore } = await getTickets(queries);
  const last = items.at(-1);
  const nextCursor = hasMore && last
    ? encodeCursor(last.createdAt, last.id)
    : null;

  res.status(200).json({ data: items, meta: { nextCursor } });
});

ticketsRouter.get('/:ticketId', async (req, res) => {
  const team = req.membershipTeam;
  if (!team) {
    sendTeamNotFound(res);
    return;
  }

  const { data, error } = validateID(req.params.ticketId);
  if (!data || error) {
    sendTicketNotFound(res);
    return;
  }

  const ticket = await getTicketByID(team.id, data.id);
  if (!ticket) {
    sendTicketNotFound(res);
    return;
  }

  res.status(200).json({ data: ticket });
});

ticketsRouter.post('/', async (req, res) => {
  const user = req.currentUser;
  if (!user) {
    sendUnauthorized(res);
    return;
  }

  const team = req.membershipTeam;
  if (!team) {
    sendTeamNotFound(res);
    return;
  }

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

  const newTicket = await createTicket(team.id, user.id, data);
  if (!newTicket) {
    sendAssigneeNotAMember(res);
    return;
  }

  res
    .status(201)
    .location(`/teams/${team.id}/tickets/${newTicket.id}`)
    .json({ data: newTicket });
});

ticketsRouter.put('/:ticketId', async (req, res) => {
  const team = req.membershipTeam;
  if (!team) {
    sendTeamNotFound(res);
    return;
  }

  const idValidationResult = validateID(req.params.ticketId);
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

  const { status, ticket } = await updateTicket(team.id, id, data);
  if (status === 'empty') {
    sendTicketNotFound(res);
    return;
  }

  if (status === 'not_a_member') {
    sendAssigneeNotAMember(res);
    return;
  }

  res
    .status(200)
    .json({ data: ticket });
});

ticketsRouter.delete('/:ticketId', async (req, res) => {
  const team = req.membershipTeam;
  if (!team) {
    sendTeamNotFound(res);
    return;
  }

  if (team.role !== 'owner') {
    sendForbidden(res);
    return;
  }

  const idValidationResult = validateID(req.params.ticketId);
  if (!idValidationResult.data || idValidationResult.error) {
    sendTicketNotFound(res);
    return;
  }

  const id = idValidationResult.data.id;

  const isSucceed = await deleteTicket(team.id, id);
  if (!isSucceed) {
    sendTicketNotFound(res);
    return;
  }

  res.status(204).end();
});

ticketsRouter.use('/:ticketId/comments', ticketCommentsRouter);
