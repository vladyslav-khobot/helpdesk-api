import type { Request } from 'express';
import { Router } from 'express';

import { sendUserNotFound } from '#modules/users/users.helpers.ts';
import { getUserByEmail } from '#modules/users/users.repository.ts';
import { sendForbidden, sendValidationError } from '#shared/helpers.ts';
import { validateID } from '#utils/validation.ts';

import { sendTeamNotFound } from '../teams.helpers.ts';
import { sendAlreadyMember, sendLastOwner, sendMemberNotFound } from './members.helpers.ts';
import { addTeamMember, changeTeamMemberRole, deleteTeamMember, getTeamMembers } from './members.repository.ts';
import type { IChangeMemberParams } from './members.types.ts';
import { validateAddTeamMemberData, validateChangeRoleData } from './members.validation.ts';

export const teamMembersRouter = Router({ mergeParams: true });

teamMembersRouter.get('/', async (req: Request, res) => {
  const membershipTeam = req.membershipTeam;
  if (!membershipTeam) {
    sendTeamNotFound(res);
    return;
  }

  const members = await getTeamMembers(membershipTeam.id);
  res.status(200).json({ data: members });
});

teamMembersRouter.post('/', async (req: Request, res) => {
  const membershipTeam = req.membershipTeam;
  if (!membershipTeam || membershipTeam.role !== 'owner') {
    sendForbidden(res);
    return;
  }

  const { data, error } = validateAddTeamMemberData(req.body);
  if (!data || error) {
    sendValidationError(res, error);
    return;
  }

  const user = await getUserByEmail(data.email);
  if (!user) {
    sendUserNotFound(res);
    return;
  }

  const member = await addTeamMember(membershipTeam.id, user.id, data.role);
  if (!member) {
    sendAlreadyMember(res);
    return;
  }

  res.status(201).json({ data: member });
});

teamMembersRouter.patch('/:userId', async (req: Request<IChangeMemberParams>, res) => {
  const membershipTeam = req.membershipTeam;
  if (!membershipTeam || membershipTeam.role !== 'owner') {
    sendForbidden(res);
    return;
  }

  const userIdValidationResult = validateID(req.params.userId);
  if (!userIdValidationResult.data || userIdValidationResult.error) {
    sendMemberNotFound(res);
    return;
  }

  const { data, error } = validateChangeRoleData(req.body);
  if (!data || error) {
    sendValidationError(res, error);
    return;
  }

  const { id: userId } = userIdValidationResult.data;

  const { status, member } = await changeTeamMemberRole(membershipTeam.id, userId, data.role);
  if (status === 'not_found') {
    sendMemberNotFound(res);
    return;
  }

  if (status === 'last_owner') {
    sendLastOwner(res);
    return;
  }

  return res.status(200).json({ data: member });
});

teamMembersRouter.delete('/:userId', async (req: Request<IChangeMemberParams>, res) => {
  const userIdValidationResult = validateID(req.params.userId);
  if (!userIdValidationResult.data || userIdValidationResult.error) {
    sendMemberNotFound(res);
    return;
  }

  const { id: userId } = userIdValidationResult.data;

  const membershipTeam = req.membershipTeam;
  if (!membershipTeam || (membershipTeam.role !== 'owner' && userId !== req.currentUser?.id)) {
    sendForbidden(res);
    return;
  }

  const status = await deleteTeamMember(membershipTeam.id, userId);
  if (status === 'not_found') {
    sendMemberNotFound(res);
    return;
  }

  if (status === 'last_owner') {
    sendLastOwner(res);
    return;
  }

  return res.status(204).end();
});
