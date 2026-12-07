import { describe, expect, it } from 'vitest';

import { encodeCursor, decodeCursor } from '#shared/cursor.ts';

describe('Tickets cursor', () => {
  it('returns same ID and Date after encoding and decoding', () => {
    const id = crypto.randomUUID();
    const date = new Date();

    const cursor = encodeCursor(date, id);
    const parsedCursor = decodeCursor(cursor);

    expect(parsedCursor?.id).toBe(id);
    expect(parsedCursor?.createdAt).toBe(date.toISOString());
  });

  it('`decodeTicketsCursor` returns `null` for invalid payload', () => {
    const res = decodeCursor('abc');
    expect(res).toBeNull();
  });
});
