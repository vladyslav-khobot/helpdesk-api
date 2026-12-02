import { describe, expect, it } from 'vitest';

import { encodeTicketsCursor, decodeTicketsCursor } from '../tickets.cursor.ts';

describe('Tickets cursor', () => {
  it('returns same ID and Date after encoding and decoding', () => {
    const id = crypto.randomUUID();
    const date = new Date();

    const cursor = encodeTicketsCursor(date, id);
    const parsedCursor = decodeTicketsCursor(cursor);

    expect(parsedCursor?.id).toBe(id);
    expect(parsedCursor?.createdAt).toBe(date.toISOString());
  });

  it('`decodeTicketsCursor` returns `null` for invalid payload', () => {
    const res = decodeTicketsCursor('abc');
    expect(res).toBeNull();
  });
});
