import process from 'node:process';
import express from 'express';

interface IAppInfo {
  name: string;
  environment: string;
  nodeVersion: string;
  pid: number;
}

const keyTitles: Record<keyof IAppInfo, string> = {
  name: 'Application',
  environment: 'Environment',
  nodeVersion: 'Node.js',
  pid: 'Process ID',
};

const appName: string = process.env.APP_NAME || 'helpdesk-api';
const appEnv: string = process.env.APP_ENV || 'development';

const getAppInfo = (): IAppInfo => {

  return {
    name: appName,
    environment: appEnv,
    nodeVersion: process.version,
    pid: process.pid,
  };
};

const message = Object.entries(getAppInfo()).reduce((res, [key, value]) => {
  return `${res}\n${keyTitles[key as keyof IAppInfo]}: ${value}`.trim();
}, '');
console.log(message);

const app = express();

app.use((req, _res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

app.get('/health', (_, res) => {
  const appInfo = getAppInfo();
  res.status(200).json({
    status: 'ok',
    service: appInfo.name,
  });
});

app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  });
});

app.listen(3000, '127.0.0.1', err => {
  if (err) throw err;
});
