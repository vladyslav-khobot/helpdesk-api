import type { Response } from 'express';

import type { IError } from '#shared/types.ts';

export const sendCommentNotFound = (res: Response) => {
  res.status(404).json({
    error: {
      code: 'TICKET_COMMENT_NOT_FOUND',
      message: 'Ticket comment not found',
    },
  } satisfies IError);
};
