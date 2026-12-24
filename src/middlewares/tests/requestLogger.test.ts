import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { app } from '#app.ts';
import { pool } from '#db/pool.ts';
import { logger } from '#logger.ts';
import { loginAs } from '#tests/auth.ts';
import { addMember, createTeam } from '#tests/factories.ts';

const UUID_REGEXP = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('X-Request-Id', () => {
  it('generates a UUID when the header is missing', async () => {
    const res = await request(app).get('/health').expect(200);

    expect(res.headers['x-request-id']).toMatch(UUID_REGEXP);
  });

  it('gives every request its own id', async () => {
    const first = await request(app).get('/health');
    const second = await request(app).get('/health');

    expect(first.headers['x-request-id']).not.toBe(second.headers['x-request-id']);
  });

  it('keeps a valid incoming id', async () => {
    const res = await request(app)
      .get('/health')
      .set('X-Request-Id', 'my-test_123')
      .expect(200);

    expect(res.headers['x-request-id']).toBe('my-test_123');
  });

  it('keeps an incoming id of exactly 128 characters', async () => {
    const id = 'a'.repeat(128);

    const res = await request(app).get('/health').set('X-Request-Id', id);

    expect(res.headers['x-request-id']).toBe(id);
  });

  it('replaces an incoming id with spaces', async () => {
    const res = await request(app)
      .get('/health')
      .set('X-Request-Id', 'bad id with spaces');

    expect(res.headers['x-request-id']).toMatch(UUID_REGEXP);
  });

  it('replaces an incoming id longer than 128 characters', async () => {
    const res = await request(app)
      .get('/health')
      .set('X-Request-Id', 'a'.repeat(129));

    expect(res.headers['x-request-id']).toMatch(UUID_REGEXP);
  });

  it('sets the header on 404 for an unknown route', async () => {
    const res = await request(app).get('/no-such-route').expect(404);

    expect(res.headers['x-request-id']).toMatch(UUID_REGEXP);
  });

  // errorHandler uses req.log: if requestLogger does not set it, this request fails with 500
  it('sets the header on 400 for an invalid JSON body', async () => {
    const res = await request(app)
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send('{oops')
      .expect(400);

    expect(res.body.error.code).toBe('INVALID_JSON');
    expect(res.headers['x-request-id']).toMatch(UUID_REGEXP);
  });
});

describe('request completed log', () => {
  // req.log is a child of the app logger: replace it with spies to read what gets logged
  const fakeLog = {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
  };

  beforeEach(() => {
    vi.spyOn(logger, 'child').mockReturnValue(fakeLog as unknown as ReturnType<typeof logger.child>);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.values(fakeLog).forEach(fn => fn.mockReset());
  });

  // 'finish' fires on the server side, so wait until the line is written;
  // the last line belongs to the request under test (loginAs makes its own requests before it)
  const waitForRequestLine = (level: 'info' | 'error') => vi.waitFor(() => {
    const call = fakeLog[level].mock.calls.filter(([, msg]) => msg === 'request completed').at(-1);
    expect(call).toBeDefined();
    return call![0];
  });

  it('creates the request logger with the request id', async () => {
    await request(app).get('/health').set('X-Request-Id', 'trace-42');

    expect(logger.child).toHaveBeenCalledWith({ reqId: 'trace-42' });
  });

  it('logs one line with method, path, status and duration', async () => {
    await request(app).get('/health').expect(200);

    const fields = await waitForRequestLine('info');

    expect(fields).toMatchObject({ method: 'GET', path: '/health', status: 200 });
    expect(fields.durationMs).toEqual(expect.any(Number));
    expect(fields.durationMs).toBeGreaterThanOrEqual(0);
    expect(fields.userId).toBeUndefined();
    expect(fakeLog.info.mock.calls.filter(([, msg]) => msg === 'request completed')).toHaveLength(1);
  });

  it('logs the full path of a nested route and the user id', async () => {
    const { agent, user } = await loginAs();
    const team = await createTeam();
    await addMember(team.id, user.id, 'owner');

    await agent.get(`/teams/${team.id}/tickets?limit=5`).expect(200);

    const fields = await waitForRequestLine('info');

    // full path from the app root, and no query string
    expect(fields).toMatchObject({
      method: 'GET',
      path: `/teams/${team.id}/tickets`,
      status: 200,
      userId: user.id,
    });
  });

  it('logs a 4xx response at info level', async () => {
    await request(app).get('/no-such-route').expect(404);

    const fields = await waitForRequestLine('info');

    expect(fields).toMatchObject({ path: '/no-such-route', status: 404 });
    expect(fakeLog.error).not.toHaveBeenCalled();
  });

  it('does not log an invalid JSON body as an error', async () => {
    await request(app)
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send('{oops')
      .expect(400);

    await waitForRequestLine('info');
    expect(fakeLog.error).not.toHaveBeenCalled();
  });

  it('logs a 5xx response at error level together with the error', async () => {
    const { agent } = await loginAs();

    vi.spyOn(pool, 'query').mockRejectedValue(new Error('database is down'));

    const res = await agent.get('/teams').expect(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');

    const fields = await waitForRequestLine('error');
    expect(fields).toMatchObject({ method: 'GET', path: '/teams', status: 500 });

    const errorCall = fakeLog.error.mock.calls.find(([, msg]) => msg !== 'request completed');
    expect(errorCall?.[0].err).toBeInstanceOf(Error);
    expect(errorCall?.[0].err.message).toBe('database is down');
  });
});
