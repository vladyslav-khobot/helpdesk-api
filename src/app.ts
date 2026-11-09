import express from 'express';

import { errorHandler } from '#middlewares/errorHandler.ts';
import { notFoundHandler } from '#middlewares/notFound.ts';
import { requestLogger } from '#middlewares/requestLogger.ts';
import { healthRouter } from '#modules/health/health.router.ts';
import { ticketsRouter } from '#modules/tickets/tickets.router.ts';


export const app = express();

app.use(requestLogger);

app.use(express.json());

app.use('/health', healthRouter);

app.use('/tickets', ticketsRouter);

app.use(notFoundHandler);

app.use(errorHandler);
