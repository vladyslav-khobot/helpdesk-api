import type { RequestHandler } from 'express';

import { getSessionTokenHash, sendUnauthorized } from '#modules/auth/auth.helpers.ts';
import { getUserBySessionTokenHash } from '#modules/auth/auth.repository.ts';

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = req.cookies.sid;
  if (!token || typeof token !== 'string') {
    sendUnauthorized(res);
    return;
  }

  const tokenHash = getSessionTokenHash(token);
  const user = await getUserBySessionTokenHash(tokenHash);

  if (!user) {
    sendUnauthorized(res);
    return;
  }

  req.currentUser = user;
  next();
};
