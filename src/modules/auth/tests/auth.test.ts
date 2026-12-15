import crypto from 'node:crypto';
import request from 'supertest';
import type { Response } from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '#app.ts';
import { pool } from '#db/pool.ts';
import { verifyPassword } from '#modules/users/users.password.ts';
import { loginAs } from '#tests/auth.ts';
import { createUser, DEFAULT_USER_PASSWORD } from '#tests/factories.ts';

const EMAIL = 'anna@example.com';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// 32 random bytes in base64url = 43 chars without `=` padding
const TOKEN_REGEXP = /^[A-Za-z0-9_-]{43}$/;

const getSidCookie = (res: Response) => {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  return header?.find((cookie) => cookie.startsWith('sid='));
};

const getSidToken = (res: Response) => {
  const cookie = getSidCookie(res);
  return cookie?.split(';')[0].slice('sid='.length);
};

const sha256 = (token: string) => crypto
  .createHash('sha256')
  .update(token)
  .digest();

const countSessions = async (userId?: string) => {
  const { rows } = await pool.query<{ count: number }>(
    'SELECT count(*)::int AS count FROM sessions WHERE $1::uuid IS NULL OR user_id = $1',
    [userId ?? null],
  );
  return rows[0].count;
};

const getPasswordHash = async (userId: string) => {
  const { rows } = await pool.query<{ password_hash: string }>(
    'SELECT password_hash FROM users WHERE id = $1',
    [userId],
  );
  return rows[0].password_hash;
};

// A valid argon2id hash with older (weaker) parameters, as if made before the current settings
const makeOldHash = (password: string) => {
  const salt = crypto.randomBytes(16);
  const hash = crypto.argon2Sync('argon2id', {
    message: password,
    nonce: salt,
    memory: 12288,
    passes: 3,
    parallelism: 1,
    tagLength: 32,
  });
  const toBase64 = (buffer: Buffer) =>
    buffer.toString('base64').replace(/=+$/, '');

  return ['', 'argon2id', 'v=19', 'm=12288,t=3,p=1', toBase64(salt), toBase64(hash)].join('$');
};

const expireSessions = async () => {
  await pool.query('UPDATE sessions SET expires_at = now() - interval \'1 second\'');
};

describe('POST /auth/login', () => {
  it('returns 200 with the user and no password hash', async () => {
    const user = await createUser({ email: EMAIL });

    const res = await request(app)
      .post('/auth/login')
      .send({ email: EMAIL, password: DEFAULT_USER_PASSWORD })
      .expect(200);

    expect(Object.keys(res.body.data).sort()).toEqual(['createdAt', 'email', 'id', 'updatedAt']);
    expect(res.body.data.id).toBe(user.id);
    expect(res.body.data.email).toBe(EMAIL);
    expect(res.text).not.toContain('$argon2id$');
  });

  it('sets the `sid` cookie with HttpOnly, SameSite=Lax, Path=/ and a 7-day expiry', async () => {
    await createUser({ email: EMAIL });

    const res = await request(app)
      .post('/auth/login')
      .send({ email: EMAIL, password: DEFAULT_USER_PASSWORD })
      .expect(200);

    const cookie = getSidCookie(res);
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/; HttpOnly/);
    expect(cookie).toMatch(/; SameSite=Lax/);
    expect(cookie).toMatch(/; Path=\//);

    // secure comes from config and is off outside production
    expect(cookie).not.toMatch(/; Secure/);

    const expires = new Date(/; Expires=([^;]+)/.exec(cookie ?? '')?.[1] ?? '').getTime();

    // expires has a precision of 1 second
    expect(Math.abs(expires - (Date.now() + SEVEN_DAYS_MS))).toBeLessThan(5000);
  });

  it('stores the SHA-256 of the token, not the token itself, with a 7-day lifetime', async () => {
    const user = await createUser({ email: EMAIL });

    const res = await request(app)
      .post('/auth/login')
      .send({ email: EMAIL, password: DEFAULT_USER_PASSWORD })
      .expect(200);

    const token = getSidToken(res) ?? '';
    expect(token).toMatch(TOKEN_REGEXP);

    const { rows } = await pool.query<{ user_id: string; token_hash: Buffer; ttl_ms: number }>(
      `
        SELECT user_id, token_hash, (extract(epoch FROM expires_at - created_at) * 1000)::bigint::int AS ttl_ms
        FROM sessions
      `,
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].user_id).toBe(user.id);
    expect(rows[0].token_hash).toEqual(sha256(token));
    expect(rows[0].token_hash.toString()).not.toContain(token);
    expect(Math.abs(rows[0].ttl_ms - SEVEN_DAYS_MS)).toBeLessThan(1000);
  });

  it('accepts the email in another case and with spaces', async () => {
    await createUser({ email: EMAIL });

    await request(app)
      .post('/auth/login')
      .send({ email: `  ${EMAIL.toUpperCase()}  `, password: DEFAULT_USER_PASSWORD })
      .expect(200);
  });

  it('gives a new token on every login and keeps the older sessions', async () => {
    const user = await createUser({ email: EMAIL });

    const login = () => request(app)
      .post('/auth/login')
      .send({ email: EMAIL, password: DEFAULT_USER_PASSWORD })
      .expect(200);

    const first = await login();
    const second = await login();

    expect(getSidToken(first)).not.toBe(getSidToken(second));
    expect(await countSessions(user.id)).toBe(2);
  });

  it('ignores a `sid` cookie sent with the login and issues a new token', async () => {
    await createUser({ email: EMAIL });

    const res = await request(app)
      .post('/auth/login')
      .set('Cookie', 'sid=attacker-chosen-token')
      .send({ email: EMAIL, password: DEFAULT_USER_PASSWORD })
      .expect(200);

    expect(getSidToken(res)).toMatch(TOKEN_REGEXP);
    expect(getSidToken(res)).not.toBe('attacker-chosen-token');
  });

  it('returns 401 INVALID_CREDENTIALS for a wrong password and creates no session', async () => {
    await createUser({ email: EMAIL });

    const res = await request(app)
      .post('/auth/login')
      .send({ email: EMAIL, password: `${DEFAULT_USER_PASSWORD}!` })
      .expect(401);

    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(getSidCookie(res)).toBeUndefined();
    expect(await countSessions()).toBe(0);
  });

  it('returns the same 401 for an unknown email as for a wrong password', async () => {
    await createUser({ email: EMAIL });

    const wrongPassword = await request(app)
      .post('/auth/login')
      .send({ email: EMAIL, password: `${DEFAULT_USER_PASSWORD}!` })
      .expect(401);

    const unknownEmail = await request(app)
      .post('/auth/login')
      .send({ email: 'nobody@example.com', password: DEFAULT_USER_PASSWORD })
      .expect(401);

    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(getSidCookie(unknownEmail)).toBeUndefined();
  });

  it.each<[string, object, string[]]>([
    ['no password', { email: EMAIL }, ['password']],
    ['an empty password', { email: EMAIL, password: '' }, ['password']],
    ['a password longer than 64', { email: EMAIL, password: 'a'.repeat(65) }, ['password']],
    ['a password that is a number', { email: EMAIL, password: 123456 }, ['password']],
    ['no email', { password: DEFAULT_USER_PASSWORD }, ['email']],
    ['an invalid email', { email: 'anna', password: DEFAULT_USER_PASSWORD }, ['email']],
    ['an empty object', {}, ['email', 'password']],
  ])('returns 400 VALIDATION_ERROR for %s', async (_, body, fields) => {
    const res = await request(app)
      .post('/auth/login')
      .send(body)
      .expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');

    const errorFields = (res.body.error.details as { field: string }[]).map(({ field }) => field).sort();
    expect(errorFields).toEqual(fields);
  });

  it('rehashes a password hash made with older parameters', async () => {
    const user = await createUser({ email: EMAIL });
    const oldHash = makeOldHash(DEFAULT_USER_PASSWORD);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [oldHash, user.id]);

    await request(app)
      .post('/auth/login')
      .send({ email: EMAIL, password: DEFAULT_USER_PASSWORD })
      .expect(200);

    const newHash = await getPasswordHash(user.id);
    expect(newHash).not.toBe(oldHash);
    expect(newHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    await expect(verifyPassword(DEFAULT_USER_PASSWORD, newHash)).resolves.toBe(true);
  });

  it('keeps a password hash made with the current parameters', async () => {
    const user = await createUser({ email: EMAIL });
    const hashBefore = await getPasswordHash(user.id);

    await request(app)
      .post('/auth/login')
      .send({ email: EMAIL, password: DEFAULT_USER_PASSWORD })
      .expect(200);

    expect(await getPasswordHash(user.id)).toBe(hashBefore);
  });

  it('does not rehash on a wrong password', async () => {
    const user = await createUser({ email: EMAIL });
    const oldHash = makeOldHash(DEFAULT_USER_PASSWORD);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [oldHash, user.id]);

    await request(app)
      .post('/auth/login')
      .send({ email: EMAIL, password: `${DEFAULT_USER_PASSWORD}!` })
      .expect(401);

    expect(await getPasswordHash(user.id)).toBe(oldHash);
  });

  it('removes expired sessions of this user only', async () => {
    const { user } = await loginAs({ email: EMAIL });
    const { user: otherUser } = await loginAs({ email: 'other@example.com' });
    await expireSessions();

    await request(app)
      .post('/auth/login')
      .send({ email: EMAIL, password: DEFAULT_USER_PASSWORD })
      .expect(200);

    // the expired one is gone, only the new one is left
    expect(await countSessions(user.id)).toBe(1);
    expect(await countSessions(otherUser.id)).toBe(1);
  });
});

describe('GET /auth/me', () => {
  it('returns 200 with the logged-in user', async () => {
    const { agent, user } = await loginAs({ email: EMAIL });

    const res = await agent
      .get('/auth/me')
      .expect(200);

    // JSON turns dates into ISO strings
    expect(res.body.data).toEqual(JSON.parse(JSON.stringify(user)));
  });

  it('returns 401 UNAUTHORIZED without a cookie', async () => {
    const res = await request(app)
      .get('/auth/me')
      .expect(401);

    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 UNAUTHORIZED for an unknown token', async () => {
    await loginAs({ email: EMAIL });

    const res = await request(app)
      .get('/auth/me')
      .set('Cookie', `sid=${crypto.randomBytes(32).toString('base64url')}`)
      .expect(401);

    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 UNAUTHORIZED for an expired session', async () => {
    const { agent } = await loginAs({ email: EMAIL });
    await expireSessions();

    const res = await agent
      .get('/auth/me')
      .expect(401);

    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 UNAUTHORIZED after the user is deleted', async () => {
    const { agent, user } = await loginAs({ email: EMAIL });
    await pool.query('DELETE FROM users WHERE id = $1', [user.id]);

    await agent
      .get('/auth/me')
      .expect(401);
  });

  // cookie-parser turns `j:{...}` cookies into objects, so `sid` is not always a string
  it('returns 401 UNAUTHORIZED for a JSON cookie', async () => {
    const res = await request(app)
      .get('/auth/me')
      .set('Cookie', `sid=${encodeURIComponent('j:{"a":1}')}`)
      .expect(401);

    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('POST /auth/logout', () => {
  it('returns 204, deletes the session and clears the cookie', async () => {
    const { agent, user } = await loginAs({ email: EMAIL });

    const res = await agent
      .post('/auth/logout')
      .expect(204);

    expect(await countSessions(user.id)).toBe(0);
    expect(getSidCookie(res)).toMatch(/^sid=;/);
    expect(getSidCookie(res)).toMatch(/; Expires=Thu, 01 Jan 1970 00:00:00 GMT/);
    expect(getSidCookie(res)).toMatch(/; Path=\//);

    await agent
      .get('/auth/me')
      .expect(401);
  });

  it('makes a copied cookie useless', async () => {
    await createUser({ email: EMAIL });
    const loginRes = await request(app)
      .post('/auth/login')
      .send({ email: EMAIL, password: DEFAULT_USER_PASSWORD })
      .expect(200);
    const cookie = `sid=${getSidToken(loginRes)}`;

    await request(app)
      .post('/auth/logout')
      .set('Cookie', cookie)
      .expect(204);

    await request(app)
      .get('/auth/me')
      .set('Cookie', cookie)
      .expect(401);
  });

  it('deletes only the current session', async () => {
    const { agent: phone, user } = await loginAs({ email: EMAIL });

    const laptop = request.agent(app);
    await laptop
      .post('/auth/login')
      .send({ email: EMAIL, password: DEFAULT_USER_PASSWORD })
      .expect(200);

    await phone
      .post('/auth/logout')
      .expect(204);

    expect(await countSessions(user.id)).toBe(1);
    await laptop
      .get('/auth/me')
      .expect(200);
  });

  it('returns 204 without a cookie', async () => {
    await request(app)
      .post('/auth/logout')
      .expect(204);
  });

  it('returns 204 for an unknown token', async () => {
    await request(app)
      .post('/auth/logout')
      .set('Cookie', 'sid=unknown')
      .expect(204);
  });

  it('returns 204 for a JSON cookie', async () => {
    await request(app)
      .post('/auth/logout')
      .set('Cookie', `sid=${encodeURIComponent('j:{"a":1}')}`)
      .expect(204);
  });

  it('returns 204 when called twice', async () => {
    const { agent } = await loginAs({ email: EMAIL });

    await agent
      .post('/auth/logout')
      .expect(204);

    await agent
      .post('/auth/logout')
      .expect(204);
  });
});

describe('Protected routes', () => {
  it('GET /teams returns 401 UNAUTHORIZED without a cookie', async () => {
    const res = await request(app)
      .get('/teams')
      .expect(401);

    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('POST /teams returns 401 without a cookie and creates nothing', async () => {
    await request(app)
      .post('/teams')
      .send({ name: 'New team' })
      .expect(401);

    const { rows } = await pool.query<{ count: number }>('SELECT count(*)::int AS count FROM teams');
    expect(rows[0].count).toBe(0);
  });

  // tickets are mounted inside /teams, so requireAuth covers them too
  it('GET /teams/:teamId/tickets returns 401 without a cookie', async () => {
    const res = await request(app)
      .get(`/teams/${crypto.randomUUID()}/tickets`)
      .expect(401);

    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /teams returns 401 for an expired session', async () => {
    const { agent } = await loginAs({ email: EMAIL });
    await expireSessions();

    await agent
      .get('/teams')
      .expect(401);
  });

  it('GET /teams returns 200 with a valid session', async () => {
    const { agent } = await loginAs({ email: EMAIL });

    await agent
      .get('/teams')
      .expect(200);
  });

  // registration has to stay open, otherwise nobody can get the first account
  it('POST /users works without a cookie', async () => {
    await request(app)
      .post('/users')
      .send({ email: EMAIL, password: DEFAULT_USER_PASSWORD })
      .expect(201);
  });
});
