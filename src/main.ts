import process from 'node:process';
import express from 'express';
import type { ErrorRequestHandler } from 'express';
import { randomUUID } from 'node:crypto';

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

interface ICreateTicketData {
  title: string;
  description: string;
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

const validateTicketData = (data: unknown): ICreateTicketData | null => {
  if (!data
    || typeof data !== 'object'
    || !('title' in data)
    || typeof data.title !== 'string'
    || !('description' in data)
    || typeof data.description !== 'string'
  ) {
    return null;
  }

  const trimmedTitle = data.title.trim();
  const trimmedDescription = data.description.trim();

  if (!trimmedTitle || !trimmedDescription) {
    return null;
  }

  return {
    title: trimmedTitle,
    description: trimmedDescription,
  };
};

interface IError {
  error: {
    code: string;
    message: string;
  };
}

const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  console.error(err);

  const internalError: IError = {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    },
  };

  if (typeof err !== 'object' || !err) {
    res.status(500).json(internalError);
    return;
  }

  if ('type' in err && typeof err.type === 'string' && err.type === 'entity.parse.failed') {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must be a valid JSON object or array',
      },
    } satisfies IError);
    return;
  }

  if ('status' in err && typeof err.status === 'number' && Number.isInteger(err.status)) {
    if (err.status === 413) {
      res.status(err.status).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Request body is too large',
        }
      } satisfies IError);
      return;
    }

    if (err.status >= 400 && err.status < 500) {
      res.status(err.status).json({
        error: {
          code: 'REQUEST_ERROR',
          message: 'Request could not be processed',
        }
      } satisfies IError);
      return;
    }
  }

  res.status(500).json(internalError);
};

const app = express();

app.use((req, _res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

app.use(express.json());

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
    } satisfies IError);

    return;
  }

  res.status(200).json({ data: ticket });
});

app.post('/tickets', (req, res) => {
  const ticketData: unknown = req.body;
  const validData = validateTicketData(ticketData);
  if (!validData) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Title and description must be non-empty strings',
      },
    } satisfies IError);
    return;
  }

  const newTicket: ITicket = {
    id: randomUUID(),
    title: validData.title,
    description: validData.description,
    status: 'open',
  };

  tickets.push(newTicket);

  res.status(201).location(`/tickets/${newTicket.id}`).json({ data: newTicket });
});

app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  } satisfies IError);
});

app.use(errorHandler);

app.listen(3000, '127.0.0.1', err => {
  if (err) throw err;
});
