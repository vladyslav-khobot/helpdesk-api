import { describe, expect, it } from 'vitest';

import { getNewSessionToken, getSessionTokenHash } from '../auth.helpers.ts';

// 32 random bytes in base64url = 43 chars without `=` padding
const TOKEN_REGEXP = /^[A-Za-z0-9_-]{43}$/;

describe('getSessionTokenHash', () => {
  it('returns SHA-256 of the token as 32 bytes', () => {
    // Known SHA-256 test vector for "abc"
    const hash = getSessionTokenHash('abc');

    expect(hash).toBeInstanceOf(Buffer);
    expect(hash.toString('hex')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('returns the same hash for the same token', () => {
    expect(getSessionTokenHash('token')).toEqual(getSessionTokenHash('token'));
  });

  it('returns different hashes for different tokens', () => {
    expect(getSessionTokenHash('token')).not.toEqual(getSessionTokenHash('token2'));
  });
});

describe('getNewSessionToken', () => {
  it('returns a base64url token of 32 bytes', () => {
    const { token } = getNewSessionToken();

    expect(token).toMatch(TOKEN_REGEXP);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
  });

  it('returns the hash of the returned token', () => {
    const { token, tokenHash } = getNewSessionToken();
    expect(tokenHash).toEqual(getSessionTokenHash(token));
  });

  it('returns a new token on every call', () => {
    const tokens = new Set(Array.from({ length: 100 }, () => getNewSessionToken().token));
    expect(tokens.size).toBe(100);
  });
});
