import { Router } from 'express';

import { sendUnauthorized } from '#modules/auth/auth.helpers.ts';
import { ticketsRouter } from '#modules/tickets/tickets.router.ts';
import { requireTeamMember } from '#middlewares/requireTeamMember.ts';
import { sendForbidden, sendValidationError } from '#shared/helpers.ts';

import { teamMembersRouter } from './members/members.router.ts';
import { sendTeamNotFound } from './teams.helpers.ts';
import { createTeam, getUserTeams, removeTeam } from './teams.repository.ts';
import { validateCreateTeamData } from './teams.validation.ts';

export const teamsRouter = Router();

teamsRouter.use('/:teamId', requireTeamMember);

teamsRouter.use('/:teamId/tickets', ticketsRouter);

teamsRouter.get('/', async (req, res) => {
  const user = req.currentUser;
  if (!user) {
    sendUnauthorized(res);
    return;
  }

  const teams = await getUserTeams(user.id);
  res.status(200).json({ data: teams });
});

teamsRouter.get('/:teamId', async (req, res) => {
  const membershipTeam = req.membershipTeam;
  if (!membershipTeam) {
    sendTeamNotFound(res);
    return;
  }

  res.status(200).json({ data: membershipTeam });
});

teamsRouter.post('/', async (req, res) => {
  const user = req.currentUser;
  if (!user) {
    sendUnauthorized(res);
    return;
  }

  const { data, error } = validateCreateTeamData(req.body);
  if (!data || error) {
    sendValidationError(res, error);
    return;
  }

  const team = await createTeam(user.id, data.name);
  res
    .status(201)
    .location(`/teams/${team.id}`)
    .json({ data: team });
});

teamsRouter.delete('/:teamId', async (req, res) => {
  const membershipTeam = req.membershipTeam;
  if (!membershipTeam || membershipTeam.role !== 'owner') {
    sendForbidden(res);
    return;
  }

  await removeTeam(membershipTeam.id);
  res.status(204).end();
});

teamsRouter.use('/:teamId/members', teamMembersRouter);
