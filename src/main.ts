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

interface ITicket {
  id: string;
  title: string;
  description: string;
  status: 'open' | 'in_progress' | 'closed';
}

const tickets: ITicket[] = [
  {
    id: '1',
    title: 'Sign up error',
    description: 'User cannot be signed up',
    status: 'open',
  },
  {
    id: '2',
    title: 'App crashing',
    description: 'Android app crashing',
    status: 'in_progress',
  },
];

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

app.get('/tickets', (_, res) => {
  res.status(200).json({ data: tickets });
});

app.get('/tickets/:id', (req, res) => {
  const ticket = tickets.find(({ id }) => id === req.params.id);
  if (!ticket) {
    res.status(404).json({
      error: {
        code: 'TICKET_NOT_FOUND',
        message: 'Ticket not found',
      },
    });

    return;
  }

  res.status(200).json({ data: ticket });
})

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
