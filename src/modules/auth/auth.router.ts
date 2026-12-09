import { Router } from 'express';

import { config } from '#config.ts';
import {
  getNewSessionToken,
  getSessionTokenHash,
  sendInvalidCredentials,
  sendUnauthorized
} from '#modules/auth/auth.helpers.ts';
import {
  createSession,
  getUserWithHashByEmail,
  removeExpiredUserSessions,
  removeSessionByTokenHash
} from '#modules/auth/auth.repository.ts';
import { DUMMY_USER_PASSWORD_HASH, hashPassword, needsRehash, verifyPassword } from '#modules/users/users.password.ts';
import { updateUserPasswordHash } from '#modules/users/users.repository.ts';
import type { IUser } from '#modules/users/users.types.ts';
import { requireAuth } from '#middlewares/requireAuth.ts';
import type { IValidationError } from '#shared/types.ts';
import { getValidationErrorDetails } from '#utils/validation.ts';

import { validateLogInData } from './auth.validation.ts';

export const authRouter = Router();

authRouter.post('/login', async (req, res) => {
  // validate body
  const { data, error } = validateLogInData(req.body);
  if (!data || error) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request body is invalid',
        details: getValidationErrorDetails(error),
      },
    } satisfies IValidationError);
    return;
  }

  // get user with password hash
  const { email, password } = data;
  const userWithHash = await getUserWithHashByEmail(email);
  if (!userWithHash) {
    // to not differ by timing from the existing user check
    await verifyPassword(password, DUMMY_USER_PASSWORD_HASH);

    sendInvalidCredentials(res);
    return;
  }

  // verify passed password
  const isPasswordValid = await verifyPassword(password, userWithHash.passwordHash);
  if (!isPasswordValid) {
    sendInvalidCredentials(res);
    return;
  }

  // update password hash if needed
  const isRehashNeeded = needsRehash(userWithHash.passwordHash);
  if (isRehashNeeded) {
    const newPasswordHash = await hashPassword(password);
    await updateUserPasswordHash(userWithHash.id, newPasswordHash);
  }

  // remove expired user sessions
  await removeExpiredUserSessions(userWithHash.id);

  // create new session
  const { token, tokenHash } = getNewSessionToken();

  const expires = await createSession({ userId: userWithHash.id, tokenHash });

  // set cookie with session token
  res.cookie('sid', token, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'lax',
    path: '/',
    expires,
  });

  // return user
  const user: IUser = {
    id: userWithHash.id,
    email: userWithHash.email,
    createdAt: userWithHash.createdAt,
    updatedAt: userWithHash.updatedAt,
  };

  res.status(200).json({ data: user });
});

authRouter.post('/logout', async (req, res) => {
  const token = req.cookies.sid;
  if (token && typeof token === 'string') {
    const tokenHash = getSessionTokenHash(token);
    await removeSessionByTokenHash(tokenHash);
  }

  res.clearCookie('sid', { path: '/' });
  res.status(204).end();
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = req.currentUser;
  if (!user) {
    sendUnauthorized(res);
    return;
  }

  res.status(200).json({ data: user });
});
