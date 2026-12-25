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
