import { pool } from '#db/pool.ts';

import { app } from './app.ts';
import { config } from './config.ts';
import type { IAppInfo } from './shared/types.ts';
import { getAppInfo } from './utils/app.ts';

const keyTitles: Record<keyof IAppInfo, string> = {
  name: 'Application',
  environment: 'Environment',
  nodeVersion: 'Node.js',
  pid: 'Process ID',
};

const message = Object.entries(getAppInfo()).reduce((res, [key, value]) => {
  return `${res}\n${keyTitles[key as keyof IAppInfo]}: ${value}`.trim();
}, '');
console.log(message);

// database connection check
await pool.query('SELECT 1');

app.listen(config.port, '127.0.0.1', err => {
  if (err) throw err;
});
