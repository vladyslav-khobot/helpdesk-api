import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { app } from '#app.ts';
import { pool } from '#db/pool.ts';
import { isShuttingDown } from '#lifecycle.ts';

// the real flag can only be switched on, so tests replace the reader
vi.mock('#lifecycle.ts', () => ({
  isShuttingDown: vi.fn(() => false),
  markShuttingDown: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(isShuttingDown).mockReset().mockReturnValue(false);
});

describe('GET /health', () => {
  it('returns 200 without touching the database', async () => {
    const query = vi.spyOn(pool, 'query');

    const res = await request(app).get('/health').expect(200);

    expect(res.body).toMatchObject({ status: 'ok' });
    expect(query).not.toHaveBeenCalled();
  });

  it('returns 200 while the app is shutting down', async () => {
    vi.mocked(isShuttingDown).mockReturnValue(true);

    await request(app).get('/health').expect(200);
  });
});

describe('GET /health/ready', () => {
  it('returns 200 when the database responds', async () => {
    const res = await request(app).get('/health/ready').expect(200);

    expect(res.body).toEqual({ status: 'ok', checks: { database: 'ok' } });
  });

  it('returns 503 without error details when the database query fails', async () => {
    vi.spyOn(pool, 'query').mockImplementation(
      () => Promise.reject(new Error('connect ECONNREFUSED db.internal:5432')),
    );

    const res = await request(app).get('/health/ready').expect(503);

    // exact match: the endpoint is public, the error message must stay in the logs
    expect(res.body).toEqual({ status: 'unavailable', checks: { database: 'error' } });
  });

  it('returns 503 after the timeout when the database does not respond', async () => {
    vi.spyOn(pool, 'query').mockImplementation(() => new Promise(() => {}));

    const start = performance.now();
    const res = await request(app).get('/health/ready').expect(503);
    const duration = performance.now() - start;

    expect(res.body).toEqual({ status: 'unavailable', checks: { database: 'error' } });
    expect(duration).toBeGreaterThanOrEqual(1_900);
    expect(duration).toBeLessThan(3_500);
  });

  it('returns 503 without touching the database while the app is shutting down', async () => {
    vi.mocked(isShuttingDown).mockReturnValue(true);
    const query = vi.spyOn(pool, 'query');

    const res = await request(app).get('/health/ready').expect(503);

    expect(res.body).toEqual({ status: 'shutting_down' });
    expect(query).not.toHaveBeenCalled();
  });
});
