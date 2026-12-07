import { Router } from 'express';

import { hashPassword } from '#modules/users/users.password.ts';
import type { IError, IValidationError } from '#shared/types.ts';
import { getValidationErrorDetails } from '#utils/validation.ts';

import { createUser } from './users.repository.ts';
import { validateCreateUserData } from './users.validation.ts';

export const usersRouter = Router();

usersRouter.post('/', async (req, res) => {
  const { data, error } = validateCreateUserData(req.body);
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

  const { email, password } = data;
  const passwordHash = await hashPassword(password);

  const newUser = await createUser({ email, passwordHash });
  if (!newUser) {
    res.status(409).json({
      error: {
        code: 'EMAIL_TAKEN',
        message: 'The passed email is already taken.',
      },
    } satisfies IError);
    return;
  }

  res
    .status(201)
    // TODO: uncomment when authorization is implemented
    // .location(`/users/${newUser.id}`)
    .json({ data: newUser });
});
