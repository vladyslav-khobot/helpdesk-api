import type { Response } from 'express';

import type { IError } from '#shared/types.ts';

export const sendTicketNotFound = (res: Response) => {
  res.status(404).json({
    error: {
      code: 'TICKET_NOT_FOUND',
      message: 'Ticket is not found',
    },
  } satisfies IError);
};

export const sendAssigneeNotAMember = (res: Response) => {
  res.status(422).json({
    error: {
      code: 'ASSIGNEE_NOT_MEMBER',
      message: 'Assignee must be a member of the team',
    },
  } satisfies IError);
};
