import * as z from 'zod';
import type { ITicketsCursor } from '#modules/tickets/tickets.types.ts';


const cursorSchema = z.object({
  createdAt: z.iso.datetime(),
  id: z.uuid(),
});

export const encodeTicketsCursor = (createdAt: Date, id: string): string => {
  const cursor: ITicketsCursor = { createdAt: createdAt.toISOString(), id };
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
};

export const decodeTicketsCursor = (value: string): ITicketsCursor | null => {
  try {
    const json: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf-8'));
    const { data } = cursorSchema.safeParse(json);
    return data ?? null;
  } catch {
    return null;
  }
};
