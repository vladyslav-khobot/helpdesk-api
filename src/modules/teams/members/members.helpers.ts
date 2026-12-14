import type { Response } from 'express';

import type { IError } from '#shared/types.ts';

export const sendMemberNotFound = (res: Response) => {
  res.status(404).json({
    error: {
      code: 'MEMBER_NOT_FOUND',
      message: 'Member is not found.',
    },
  } satisfies IError);
};

export const sendAlreadyMember = (res: Response) => {
  res.status(409).json({
    error: {
      code: 'ALREADY_MEMBER',
      message: 'User is already member of the team.',
    },
  } satisfies IError);
};

export const sendLastOwner = (res: Response) => {
  res.status(409).json({
    error: {
      code: 'LAST_OWNER',
      message: 'User is the last owner of the team.',
    },
  } satisfies IError);
};
