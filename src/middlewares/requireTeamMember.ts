import type { RequestHandler } from 'express';

import { sendUnauthorized } from '#modules/auth/auth.helpers.ts';
import { sendTeamNotFound } from '#modules/teams/teams.helpers.ts';
import { getUserTeam } from '#modules/teams/teams.repository.ts';
import { validateID } from '#utils/validation.ts';

export const requireTeamMember: RequestHandler = async (req, res, next) => {
  const user = req.currentUser;
  if (!user) {
    sendUnauthorized(res);
    return;
  }

  const teamIdParam = req.params.teamId;
  if (!teamIdParam || typeof teamIdParam !== 'string') {
    sendTeamNotFound(res);
    return;
  }

  const { data: teamIdData, error } = validateID(teamIdParam);
  if (!teamIdData || error) {
    sendTeamNotFound(res);
    return;
  }

  const teamId = teamIdData.id;

  const team = await getUserTeam(teamId, user.id);
  if (!team) {
    sendTeamNotFound(res);
    return;
  }

  req.membershipTeam = team;
  next();
};
