import process from 'node:process';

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
    pid: process.pid.toString(),
  };
};

const message = Object.entries(getAppInfo()).reduce((res, [key, value]) => {
  return `${res}\n${keyTitles[key as keyof IAppInfo]}: ${value}`.trim();
}, '');
console.log(message);
