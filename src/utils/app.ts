import { appEnv, appName } from '#config.ts';
import type { IAppInfo } from '#shared/types.ts';

export const getAppInfo = (): IAppInfo => {

  return {
    name: appName,
    environment: appEnv,
    nodeVersion: process.version,
    pid: process.pid,
  };
};
