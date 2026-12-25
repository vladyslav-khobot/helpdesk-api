import type { ZodType } from 'zod';
import type { ZodOpenApiRequestBodyObject, ZodOpenApiResponseObject } from 'zod-openapi';

import { errorSchema, validationErrorSchema } from '#shared/schemas.ts';

export const jsonBody = (schema: ZodType, example: unknown): ZodOpenApiRequestBodyObject => ({
  required: true,
  content: { 'application/json': { schema, example } },
});

export const jsonResponse = (description: string, schema: ZodType): ZodOpenApiResponseObject => ({
  description,
  content: { 'application/json': { schema } },
});

export const errorResponse = (description: string) => jsonResponse(description, errorSchema);

export const validationErrorResponse = (description: string) => jsonResponse(description, validationErrorSchema);
