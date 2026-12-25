import express from 'express';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';

import { openApiDocument } from '#docs/document.ts';

import { errorHandler } from '#middlewares/errorHandler.ts';
import { notFoundHandler } from '#middlewares/notFound.ts';
import { requestLogger } from '#middlewares/requestLogger.ts';
import { requireAuth } from '#middlewares/requireAuth.ts';

import { authRouter } from '#modules/auth/auth.router.ts';
import { healthRouter } from '#modules/health/health.router.ts';
import { usersRouter } from '#modules/users/users.router.ts';
import { teamsRouter } from '#modules/teams/teams.router.ts';


export const app = express();

app.use(requestLogger);

app.use(express.json());

app.use(cookieParser());

app.use('/health', healthRouter);

app.use('/auth', authRouter);

app.use('/users', usersRouter);

app.use('/teams', requireAuth, teamsRouter);

app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

app.use(notFoundHandler);

app.use(errorHandler);
