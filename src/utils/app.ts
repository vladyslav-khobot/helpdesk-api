import { config } from '#config.ts';
import type { IAppInfo } from '#shared/types.ts';

export const getAppInfo = (): IAppInfo => {

  return {
    name: config.appName,
    nodeVersion: process.version,
    pid: process.pid,
  };
};
