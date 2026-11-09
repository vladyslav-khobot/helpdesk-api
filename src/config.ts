import process from 'node:process';

export const appName: string = process.env.APP_NAME || 'helpdesk-api';
export const appEnv: string = process.env.APP_ENV || 'development';
