import process from 'node:process';
import * as z from 'zod';

import { getValidationErrorDetails } from '#utils/validation.ts';

const configSchema = z
  .object({
    APP_NAME: z
      .string('App name cannot be empty.')
      .trim()
      .min(1)
      .default('helpdesk-api'),
    APP_ENV: z
      .enum(['development', 'rc', 'prod'], 'Environment can be one of the values: development, prod, rc.')
      .default('development'),
    HOST: z
      .union([z.ipv4(), z.ipv6()], 'Host must be a valid IPv4 or IPv6 address.')
      .default('0.0.0.0'),
    PORT: z
      .coerce
      .number('Port must be a number.')
      .min(1, 'Port cannot be less than 1.')
      .max(65535, 'Port cannot be more than 65535.')
      .int('Port must be an integer value.')
      .default(3000),
    DATABASE_URL: z
      .url({ protocol: /^postgres(ql)?$/, error: 'Database URL should be a valid Postgres connection string.' }),
  })
  .transform(env => ({
    appName: env.APP_NAME,
    appEnv: env.APP_ENV,
    host: env.HOST,
    port: env.PORT,
    databaseURL: env.DATABASE_URL,
  }));

const { data, error } = configSchema.safeParse(process.env);

if (error) {
  const errorDetails = getValidationErrorDetails(error);
  throw new Error('App start error.', { cause: errorDetails });
}

const config = {
  ...data,
  cookieSecure: data.appEnv !== 'development',
  cookieSessionTtlMs: 7 * 24 * 60 * 60 * 1000, // 7 days
};

export { config };
