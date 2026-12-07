import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '#app.ts';
import { pool } from '#db/pool.ts';
import { createUser } from '#tests/factories.ts';

import { verifyPassword } from '../users.password.ts';

const EMAIL = 'anna@example.com';
const PASSWORD = 'correct horse battery staple';

const countUsers = async () => {
  const { rows } = await pool.query<{ count: number }>('SELECT count(*)::int AS count FROM users');
  return rows[0].count;
};

const getPasswordHash = async (email: string) => {
  const { rows } = await pool.query<{ password_hash: string }>(
    'SELECT password_hash FROM users WHERE email = $1',
    [email],
  );
  return rows[0]?.password_hash;
};

describe('POST /users', () => {
  it('returns 201 with the user and no password or hash in the response', async () => {
    const res = await request(app)
      .post('/users')
      .send({ email: EMAIL, password: PASSWORD })
      .expect(201);

    expect(Object.keys(res.body.data).sort()).toEqual(['createdAt', 'email', 'id', 'updatedAt']);
    expect(res.body.data.email).toBe(EMAIL);
    // No GET /users/:id yet, so there is nothing to point Location at
    expect(res.headers.location).toBeUndefined();

    // Nothing secret anywhere in the raw body, not only in the expected fields
    expect(res.text).not.toContain(PASSWORD);
    expect(res.text).not.toContain('$argon2id$');
  });

  it('stores the email trimmed and in lower case', async () => {
    const res = await request(app)
      .post('/users')
      .send({ email: '  Anna@Example.COM ', password: PASSWORD })
      .expect(201);

    expect(res.body.data.email).toBe(EMAIL);
    await expect(getPasswordHash(EMAIL)).resolves.toBeDefined();
  });

  it('stores an argon2id hash that matches the password, not the password itself', async () => {
    await request(app)
      .post('/users')
      .send({ email: EMAIL, password: PASSWORD })
      .expect(201);

    const passwordHash = await getPasswordHash(EMAIL);

    expect(passwordHash).toMatch(/^\$argon2id\$v=19\$/);
    expect(passwordHash).not.toContain(PASSWORD);
    await expect(verifyPassword(PASSWORD, passwordHash)).resolves.toBe(true);
  });

  it('stores different hashes for two users with the same password', async () => {
    await request(app).post('/users').send({ email: 'anna@example.com', password: PASSWORD }).expect(201);
    await request(app).post('/users').send({ email: 'bob@example.com', password: PASSWORD }).expect(201);

    const annaHash = await getPasswordHash('anna@example.com');
    const bobHash = await getPasswordHash('bob@example.com');

    expect(annaHash).not.toBe(bobHash);
  });

  it.each([
    ['the same email', EMAIL],
    ['the same email in another case', 'ANNA@example.com'],
    ['the same email with spaces around', `  ${EMAIL}  `],
  ])('returns 409 EMAIL_TAKEN for %s and keeps one user', async (_name, email) => {
    await createUser({ email: EMAIL });

    const res = await request(app)
      .post('/users')
      .send({ email, password: PASSWORD })
      .expect(409);

    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(await countUsers()).toBe(1);
  });

  it('creates only one user for 5 parallel requests with the same email', async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => request(app).post('/users').send({ email: EMAIL, password: PASSWORD })),
    );

    const statuses = responses.map(res => res.status).sort();

    expect(statuses).toEqual([201, 409, 409, 409, 409]);
    expect(await countUsers()).toBe(1);
  });

  it.each([
    ['15 characters (the minimum)', 15],
    ['64 characters (the maximum)', 64],
  ])('returns 201 for a password of %s', async (_name, length) => {
    await request(app)
      .post('/users')
      .send({ email: EMAIL, password: 'a'.repeat(length) })
      .expect(201);
  });

  it.each([
    ['14 characters', 'a'.repeat(14)],
    ['65 characters', 'a'.repeat(65)],
    ['a number', 123456789012345],
  ])('returns 400 with the password field for a password of %s and saves nothing', async (_name, password) => {
    const res = await request(app)
      .post('/users')
      .send({ email: EMAIL, password })
      .expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([expect.objectContaining({ field: 'password' })]);
    expect(await countUsers()).toBe(0);
  });

  it.each([
    ['without @', 'anna.example.com'],
    ['without a domain', 'anna@'],
    ['made of spaces', '   '],
    ['longer than 254 characters', `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}.com`],
  ])('returns 400 with the email field for an email %s and saves nothing', async (_name, email) => {
    const res = await request(app)
      .post('/users')
      .send({ email, password: PASSWORD })
      .expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([expect.objectContaining({ field: 'email' })]);
    expect(await countUsers()).toBe(0);
  });

  it('returns 400 with both fields for an empty object', async () => {
    const res = await request(app)
      .post('/users')
      .send({})
      .expect(400);

    const fields = res.body.error.details.map((detail: { field: string }) => detail.field).sort();

    expect(fields).toEqual(['email', 'password']);
    expect(await countUsers()).toBe(0);
  });

  it('returns 400 for a body that is not an object', async () => {
    const res = await request(app)
      .post('/users')
      .send([EMAIL, PASSWORD])
      .expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await countUsers()).toBe(0);
  });
});
