import type { Response } from 'express';
import crypto from 'node:crypto';

import type { IError } from '#shared/types.ts';

export const sendInvalidCredentials = (res: Response) => {
  res.status(401).json({
    error: {
      code: 'INVALID_CREDENTIALS',
      message: 'Email or password is incorrect',
    },
  } satisfies IError);
};

export const sendUnauthorized = (res: Response) => {
  res.status(401).json({
    error: {
      code: 'UNAUTHORIZED',
      message: 'User is unauthorized.',
    },
  } satisfies IError);
};

export const getSessionTokenHash = (token: string): Buffer => {
  return crypto.createHash('sha256').update(token).digest();
};

export const getNewSessionToken = () => {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = getSessionTokenHash(token);

  return { token, tokenHash };
};
