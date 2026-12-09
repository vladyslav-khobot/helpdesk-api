import crypto from 'node:crypto';
import { promisify } from 'node:util';

interface IDecodeHashStringResult {
  memory: number;
  passes: number;
  parallelism: number;
  tagLength: number;
  hash: Buffer;
  salt: Buffer;
}

const argon2 = promisify(crypto.argon2);

const ARGON_MEMORY = 19456 as const;
const ARGON_MAX_MEMORY = 65536 as const;
const ARGON_PASSES = 2 as const;
const ARGON_PARALLELISM = 1 as const;
const ARGON_SALT_LENGTH = 16 as const;
const ARGON_TAG_LENGTH = 32 as const;

const ARGON_ALGORITHM: crypto.Argon2Algorithm = 'argon2id' as const;
const ARGON_VERSION = 19 as const;

const BASE_64_STRING_REGEXP = /^[A-Za-z0-9+/]+$/;

export const hashPassword = async (password: string): Promise<string> => {
  const salt = crypto.randomBytes(ARGON_SALT_LENGTH);

  const hash = await argon2(ARGON_ALGORITHM, {
    message: password,
    nonce: salt,
    memory: ARGON_MEMORY,
    passes: ARGON_PASSES,
    parallelism: ARGON_PARALLELISM,
    tagLength: ARGON_TAG_LENGTH,
  });

  // collect and return PHC string
  const resArr = [
    `$${ARGON_ALGORITHM}`,
    `v=${ARGON_VERSION}`,
    `m=${ARGON_MEMORY},t=${ARGON_PASSES},p=${ARGON_PARALLELISM}`,
    salt.toString('base64').replace(/=+$/, ''),
    hash.toString('base64').replace(/=+$/, '')
  ];

  return resArr.join('$');
};

export const DUMMY_USER_PASSWORD_HASH = await hashPassword('dummy-password-for-timing');

const decodePasswordHash = (str: string): IDecodeHashStringResult | null => {
  // 1 empty + 5 defined hash parts
  const parameters = str.split('$');
  if (parameters.length !== 6) {
    return null;
  }

  const [_, algorithm, versionStr, mtp, saltStr, hashStr] = parameters;

  // algorithm and version are static
  if (algorithm !== ARGON_ALGORITHM) {
    return null;
  }

  const versionMatch = versionStr.match(/^v=(\d+)$/);
  if (!versionMatch) {
    return null;
  }

  const version = Number(versionMatch[1]);
  if (version !== ARGON_VERSION) {
    return null;
  }

  // memory, passes, parallelism
  const mtpParameters = mtp.split(',');
  if (mtpParameters.length !== 3) {
    return null;
  }

  const [m, t, p] = mtpParameters;

  const parallelismMatch = p.match(/^p=(\d+)$/);
  if (!parallelismMatch) {
    return null;
  }

  const parallelism = Number(parallelismMatch[1]);
  if (parallelism < 1 || parallelism > 4) {
    return null;
  }

  const memoryMatch = m.match(/^m=(\d+)$/);
  if (!memoryMatch) {
    return null;
  }

  const memory = Number(memoryMatch[1]);
  if (memory < (8 * parallelism) || memory > ARGON_MAX_MEMORY) {
    return null;
  }

  const passesMatch = t.match(/^t=(\d+)$/);
  if (!passesMatch) {
    return null;
  }

  const passes = Number(passesMatch[1]);
  if (passes < 1 || passes > 4) {
    return null;
  }


  // salt and hash
  if (!BASE_64_STRING_REGEXP.test(saltStr)) {
    return null;
  }

  const salt = Buffer.from(saltStr, 'base64');
  if (salt.length < 8) {
    return null;
  }

  if (!BASE_64_STRING_REGEXP.test(hashStr)) {
    return null;
  }

  const hash = Buffer.from(hashStr, 'base64');
  const tagLength = hash.length;
  if (tagLength < 4) {
    return null;
  }

  // return passed and validated values
  return {
    memory,
    passes,
    parallelism,
    tagLength,
    hash,
    salt,
  };
};

export const verifyPassword = async (password: string, passwordHash: string): Promise<boolean> => {
  const decodedHash = decodePasswordHash(passwordHash);
  if (!decodedHash) {
    return false;
  }

  const { memory, passes, parallelism, tagLength, hash, salt } = decodedHash;
  const checkHash = await argon2(ARGON_ALGORITHM, {
    message: password,
    nonce: salt,
    memory,
    passes,
    parallelism,
    tagLength,
  });

  return crypto.timingSafeEqual(hash, checkHash);
};

export const needsRehash = (passwordHash: string): boolean => {
  const decodedData = decodePasswordHash(passwordHash);
  if (!decodedData) {
    return false;
  }

  const { memory, passes, parallelism } = decodedData;
  return !(memory === ARGON_MEMORY && passes === ARGON_PASSES && parallelism === ARGON_PARALLELISM);
};
