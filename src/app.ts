import express from 'express';
import cookieParser from 'cookie-parser';

import { errorHandler } from '#middlewares/errorHandler.ts';
import { notFoundHandler } from '#middlewares/notFound.ts';
import { requestLogger } from '#middlewares/requestLogger.ts';
import { authRouter } from '#modules/auth/auth.router.ts';
import { healthRouter } from '#modules/health/health.router.ts';
import { requireAuth } from '#middlewares/requireAuth.ts';
import { ticketsRouter } from '#modules/tickets/tickets.router.ts';
import { usersRouter } from '#modules/users/users.router.ts';


export const app = express();

app.use(requestLogger);

app.use(express.json());

app.use(cookieParser());

app.use('/health', healthRouter);

app.use('/auth', authRouter);

app.use('/tickets', requireAuth, ticketsRouter);

app.use('/users', usersRouter);

app.use(notFoundHandler);

app.use(errorHandler);
