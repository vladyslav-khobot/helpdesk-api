import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

import { DUMMY_USER_PASSWORD_HASH, hashPassword, needsRehash, verifyPassword } from '../users.password.ts';

interface IHashOptions {
  memory?: number;
  passes?: number;
  parallelism?: number;
  salt?: Buffer;
  tagLength?: number;
}

type TChangePhc = (phc: string) => string;

const argon2 = promisify(crypto.argon2);

const PASSWORD = 'correct horse battery staple';

// 16 bytes of salt = 22 base64 chars, 32 bytes of hash = 43 base64 chars (no `=` padding)
const PHC_REGEXP = /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/;

const toBase64 = (buffer: Buffer) => buffer.toString('base64').replace(/=+$/, '');

// Builds a valid PHC string by hand, bypassing `hashPassword`, so tests can use any parameters
const makeHash = async (password: string, options: IHashOptions = {}) => {
  const {
    memory = 19456,
    passes = 2,
    parallelism = 1,
    salt = crypto.randomBytes(16),
    tagLength = 32,
  } = options;

  const hash = await argon2('argon2id', { message: password, nonce: salt, memory, passes, parallelism, tagLength });

  return `$argon2id$v=19$m=${memory},t=${passes},p=${parallelism}$${toBase64(salt)}$${toBase64(hash)}`;
};

// Segments after split('$'): 1 = algorithm, 2 = version, 3 = parameters, 4 = salt, 5 = hash
const replaceSegment = (phc: string, index: number, value: string) => {
  const segments = phc.split('$');
  segments[index] = value;
  return segments.join('$');
};

const getSegment = (phc: string, index: number) => phc.split('$')[index];

describe('hashPassword', () => {
  it('returns a PHC string with argon2id and the current parameters', async () => {
    const phc = await hashPassword(PASSWORD);
    expect(phc).toMatch(PHC_REGEXP);
  });

  it('returns different hashes for the same password', async () => {
    const [first, second] = await Promise.all([hashPassword(PASSWORD), hashPassword(PASSWORD)]);
    expect(first).not.toBe(second);
  });
});

describe('verifyPassword', () => {
  it('returns `true` for the correct password', async () => {
    const phc = await hashPassword(PASSWORD);
    await expect(verifyPassword(PASSWORD, phc)).resolves.toBe(true);
  });

  it('returns `false` for a wrong password', async () => {
    const phc = await hashPassword(PASSWORD);
    await expect(verifyPassword(`${PASSWORD}!`, phc)).resolves.toBe(false);
  });

  it('works with a non-ASCII password', async () => {
    const password = 'Grüße aus Zürich, ¿qué tal? 🔑';
    const phc = await hashPassword(password);

    await expect(verifyPassword(password, phc)).resolves.toBe(true);
    await expect(verifyPassword('Grüße aus Zürich, ¿qué tal?', phc)).resolves.toBe(false);
  });

  it('takes the parameters from the string, not from the current constants', async () => {
    const phc = await makeHash(PASSWORD, { memory: 32768, passes: 3, parallelism: 2 });

    await expect(verifyPassword(PASSWORD, phc)).resolves.toBe(true);
    await expect(verifyPassword(`${PASSWORD}!`, phc)).resolves.toBe(false);
  });

  // Exactly on the limits: catches `>` written as `>=` and back
  it.each<[string, IHashOptions]>([
    ['lowest memory, passes and parallelism', { memory: 8, passes: 1, parallelism: 1 }],
    ['memory exactly 8 * parallelism', { memory: 32, passes: 1, parallelism: 4 }],
    ['highest memory, passes and parallelism', { memory: 65536, passes: 4, parallelism: 4 }],
    ['shortest salt and hash', { salt: crypto.randomBytes(8), tagLength: 4 }],
  ])('accepts a hash with %s', async (_name, options) => {
    const phc = await makeHash(PASSWORD, options);

    await expect(verifyPassword(PASSWORD, phc)).resolves.toBe(true);
  });

  // Real hashes of the correct password: only the upper limit check can turn them into `false`
  it.each<[string, IHashOptions]>([
    ['memory above 65536', { memory: 65537 }],
    ['passes above 4', { passes: 5 }],
    ['parallelism above 4', { memory: 40, parallelism: 5 }],
  ])('returns `false` for a real hash with %s', async (_name, options) => {
    const phc = await makeHash(PASSWORD, options);

    await expect(verifyPassword(PASSWORD, phc)).resolves.toBe(false);
  });

  // Node cannot compute these: without the lower limit check `crypto.argon2` throws ERR_OUT_OF_RANGE
  it.each<[string, string]>([
    ['passes = 0', 'm=19456,t=0,p=1'],
    ['parallelism = 0', 'm=19456,t=2,p=0'],
    ['memory below 8 * parallelism', 'm=31,t=2,p=4'],
  ])('returns `false` without throwing for %s', async (_name, parameters) => {
    const phc = replaceSegment(await hashPassword(PASSWORD), 3, parameters);

    await expect(verifyPassword(PASSWORD, phc)).resolves.toBe(false);
  });

  it.each<[string, number, string]>([
    ['salt shorter than 8 bytes', 4, toBase64(crypto.randomBytes(7))],
    ['hash shorter than 4 bytes', 5, toBase64(crypto.randomBytes(3))],
  ])('returns `false` without throwing for %s', async (_name, index, value) => {
    const phc = replaceSegment(await hashPassword(PASSWORD), index, value);

    await expect(verifyPassword(PASSWORD, phc)).resolves.toBe(false);
  });

  // Every case uses the correct password, so only the format check can turn it into `false`
  it.each<[string, TChangePhc]>([
    ['an empty string', () => ''],
    ['a string that is not PHC', () => 'not a hash'],
    ['an extra segment at the end', (phc) => `${phc}$extra`],
    ['a missing segment', (phc) => phc.split('$').slice(0, 5).join('$')],
    ['another algorithm', (phc) => replaceSegment(phc, 1, 'argon2i')],
    ['another version', (phc) => replaceSegment(phc, 2, 'v=16')],
    ['a hex version', (phc) => replaceSegment(phc, 2, 'v=0x13')],
    ['a space in the version', (phc) => replaceSegment(phc, 2, 'v= 19')],
    ['parameters without p', (phc) => replaceSegment(phc, 3, 'm=19456,t=2')],
    ['an extra parameter', (phc) => replaceSegment(phc, 3, 'm=19456,t=2,p=1,x=5')],
    ['parameters in another order', (phc) => replaceSegment(phc, 3, 't=2,m=19456,p=1')],
    ['a number in exponent form', (phc) => replaceSegment(phc, 3, 'm=19456,t=2e0,p=1')],
    ['padding in the salt', (phc) => replaceSegment(phc, 4, `${getSegment(phc, 4)}==`)],
    ['a trailing space', (phc) => `${phc} `],
  ])('returns `false` for %s', async (_name, changePhc) => {
    const phc = changePhc(await hashPassword(PASSWORD));

    await expect(verifyPassword(PASSWORD, phc)).resolves.toBe(false);
  });

  it('returns `false` for a salt in the base64url alphabet', async () => {
    // 0xff bytes encode to `/` in base64 and to `_` in base64url; Buffer.from() would decode both
    const phc = await makeHash(PASSWORD, { salt: Buffer.alloc(16, 0xff) });
    const urlSalt = getSegment(phc, 4).replaceAll('/', '_');

    await expect(verifyPassword(PASSWORD, replaceSegment(phc, 4, urlSalt))).resolves.toBe(false);
  });
});

describe('needsRehash', () => {
  it('returns `false` for a hash made with the current parameters', async () => {
    const phc = await hashPassword(PASSWORD);
    expect(needsRehash(phc)).toBe(false);
  });

  it.each<[string, IHashOptions]>([
    ['memory', { memory: 12288 }],
    ['passes', { passes: 3 }],
    ['parallelism', { parallelism: 2 }],
    ['all parameters', { memory: 12288, passes: 3, parallelism: 2 }],
  ])('returns `true` when %s differ from the current ones', async (_, options) => {
    const phc = await makeHash(PASSWORD, options);
    expect(needsRehash(phc)).toBe(true);
  });
});

describe('DUMMY_USER_PASSWORD_HASH', () => {
  // Same parameters as real hashes, so checking against it takes the same time
  it('is made with the current parameters', () => {
    expect(DUMMY_USER_PASSWORD_HASH).toMatch(PHC_REGEXP);
    expect(needsRehash(DUMMY_USER_PASSWORD_HASH)).toBe(false);
  });

  it('does not accept an empty password', async () => {
    await expect(verifyPassword('', DUMMY_USER_PASSWORD_HASH)).resolves.toBe(false);
  });
});
