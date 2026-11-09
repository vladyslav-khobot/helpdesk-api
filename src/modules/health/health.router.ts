import { Router } from 'express';

import { getAppInfo } from '#utils/app.ts';

export const healthRouter = Router();

healthRouter.get('/', (_, res) => {
  const appInfo = getAppInfo();
  res.status(200).json({
    status: 'ok',
    service: appInfo.name,
  });
});
