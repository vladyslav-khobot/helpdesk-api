import type { Response } from 'express';

import type { IError } from '#shared/types.ts';

export const sendTeamNotFound = (res: Response) => {
  res.status(404).json({
    error: {
      code: 'TEAM_NOT_FOUND',
      message: 'Team is not found.',
    },
  } satisfies IError);
};

export const sendMemberNotFound = (res: Response) => {
  res.status(404).json({
    error: {
      code: 'MEMBER_NOT_FOUND',
      message: 'Team member is not found.',
    },
  } satisfies IError);
};
