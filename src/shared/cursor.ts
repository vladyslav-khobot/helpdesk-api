import * as z from 'zod';

import type { ICursor } from './types.ts';


const cursorSchema = z.object({
  createdAt: z.iso.datetime(),
  id: z.uuid(),
});

export const encodeCursor = (createdAt: Date, id: string): string => {
  const cursor: ICursor = { createdAt: createdAt.toISOString(), id };
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
};

export const decodeCursor = (value: string): ICursor | null => {
  try {
    const json: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf-8'));
    const { data } = cursorSchema.safeParse(json);
    return data ?? null;
  } catch {
    return null;
  }
};
