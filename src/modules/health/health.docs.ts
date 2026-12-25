import type { ZodOpenApiPathsObject } from 'zod-openapi';

import { jsonResponse } from '#docs/helpers.ts';

import { healthSchema, readinessSchema } from './health.schemas.ts';

export const healthPaths: ZodOpenApiPathsObject = {
  '/health': {
    get: {
      tags: ['Health'],
      summary: 'Check that the process is alive',
      security: [],
      responses: {
        200: jsonResponse('The process is alive', healthSchema),
      },
    },
  },
  '/health/ready': {
    get: {
      tags: ['Health'],
      summary: 'Check that the service can process requests',
      security: [],
      responses: {
        200: jsonResponse('The service is ready', readinessSchema),
        503: jsonResponse('The database is unavailable or the service is shutting down', readinessSchema),
      },
    },
  },
};
