import type { Response } from 'express';

import type { IError } from '#shared/types.ts';

export const sendTicketNotFound = (res: Response) => {
  res.status(404).json({
    error: {
      code: 'TICKET_NOT_FOUND',
      message: 'Ticket not found',
    },
  } satisfies IError);
};
