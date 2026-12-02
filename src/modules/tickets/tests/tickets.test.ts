import request from 'supertest';
import { describe, expect, it } from 'vitest';


import { app } from '#app.ts';
import { pool } from '#db/pool.ts';
import { createComment, createTicket } from '#tests/factories.ts';

import type { ITicket, TUpdateTicketData } from '../tickets.types.ts';

const generateTickets = (amount: number, sameCreatedAt = false) => {
  const createdAt = '2026-01-01T10:00:00.123456Z';

  const promises = new Array(amount)
    .fill(null)
    .map((_, i) =>
      createTicket({
        id: crypto.randomUUID(),
        ...(sameCreatedAt ? { createdAt } : { createdAt: new Date(Date.now() + i) }),
      }));

  return Promise.all(promises);
};

describe('GET /tickets', () => {
  it('returns 200 with a proper order', async () => {
    const results = await generateTickets(3);

    const res = await request(app)
      .get('/tickets')
      .expect(200);

    expect(res.body.data[0].id).toEqual(results[2].id);
    expect(res.body.data[1].id).toEqual(results[1].id);
    expect(res.body.data[2].id).toEqual(results[0].id);
  });

  it('returns 200 with a proper order for dates with microseconds', async () => {
    const results = await Promise.all([
      createTicket({ id: crypto.randomUUID(), createdAt: '2026-01-01T10:00:00.123456Z' }),
      createTicket({ id: crypto.randomUUID(), createdAt: '2026-01-01T10:00:00.123784Z' }),
      createTicket({ id: crypto.randomUUID(), createdAt: '2026-01-01T10:00:00.123213Z' }),
    ]);

    const res = await request(app)
      .get('/tickets')
      .expect(200);

    expect(res.body.data[0].id).toEqual(results[1].id);
  });

  it('returns 200 with a proper order for same date with microseconds', async () => {
    const results = await Promise.all([
      createTicket({ id: '01a23668-06da-7099-b390-86c770b29b5e', createdAt: '2026-01-01T10:00:00.123100Z' }),
      createTicket({ id: '01a23668-06da-7099-b390-86c770b39b5e', createdAt: '2026-01-01T10:00:00.123200Z' }),
      createTicket({ id: '01a23668-06da-7099-b390-86c770b19b5e', createdAt: '2026-01-01T10:00:00.123300Z' }),
    ]);

    const res = await request(app)
      .get('/tickets')
      .expect(200);

    expect(res.body.data[0].id).toEqual(results[1].id);
    expect(res.body.data[1].id).toEqual(results[0].id);
    expect(res.body.data[2].id).toEqual(results[2].id);
  });

  it('returns 200 with a default limit', async () => {
    await generateTickets(21);

    const res = await request(app)
      .get('/tickets')
      .expect(200);

    const { data, meta } = res.body;
    expect(data.length).toBe(20);
    expect(meta.nextCursor).not.toBeNull();
  });

  it('returns 200 and 1 page without cursor if tickets amount equals to default limit', async () => {
    await generateTickets(20);

    const res = await request(app)
      .get('/tickets')
      .expect(200);

    const { data, meta } = res.body;
    expect(data.length).toBe(20);
    expect(meta.nextCursor).toBeNull();
  });

  it('returns 200 with a proper min limit', async () => {
    await generateTickets(3);

    const res = await request(app)
      .get('/tickets')
      .query({ limit: 1 })
      .expect(200);

    const { data, meta } = res.body;
    expect(data.length).toBe(1);
    expect(meta.nextCursor).not.toBeNull();
  });

  it('returns 200 with a proper max limit', async () => {
    await generateTickets(3);

    const res = await request(app)
      .get('/tickets')
      .query({ limit: 100 })
      .expect(200);

    const { data, meta } = res.body;
    expect(data.length).toBe(3);
    expect(meta.nextCursor).toBeNull();
  });

  it('returns 400 with invalid number min limit', async () => {
    await generateTickets(3);

    const res = await request(app)
      .get('/tickets')
      .query({ limit: 0 })
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'limit' }],
    });
  });

  it('returns 400 with invalid number max limit', async () => {
    await generateTickets(3);

    const res = await request(app)
      .get('/tickets')
      .query({ limit: 101 })
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'limit' }],
    });
  });

  it('returns 400 with invalid text limit', async () => {
    await generateTickets(3);

    const res = await request(app)
      .get('/tickets')
      .query({ limit: 'abc' })
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'limit' }],
    });
  });

  it('returns 200 with a proper pagination', async () => {
    await generateTickets(5, true);

    let cursor = '';
    const usedIDsSet = new Set();
    while (true) {
      const res = await request(app)
        .get('/tickets')
        .query({
          limit: 2,
          ...(cursor && { cursor }),
        })
        .expect(200);

      const { data, meta } = res.body;
      (data as ITicket[]).forEach(({ id }) => {
        expect(usedIDsSet.has(id)).toBeFalsy();
        usedIDsSet.add(id);
      });

      if (!meta.nextCursor) {
        break;
      }

      cursor = meta.nextCursor;
    }

    expect(usedIDsSet.size).toEqual(5);
  });

  it('returns 200 with proper pagination and filters', async () => {
    await Promise.all([
      createTicket({ id: crypto.randomUUID(), status: 'in_progress', priority: 'high' }),
      createTicket({ id: crypto.randomUUID(), status: 'in_progress', priority: 'high' }),
      createTicket({ id: crypto.randomUUID() }),
      createTicket({ id: crypto.randomUUID(), status: 'closed' }),
      createTicket({ id: crypto.randomUUID() }),
      createTicket({ id: crypto.randomUUID(), status: 'in_progress', priority: 'high' }),
      createTicket({ id: crypto.randomUUID(), status: 'in_progress', priority: 'high' }),
      createTicket({ id: crypto.randomUUID(), status: 'in_progress', priority: 'high' }),
      createTicket({ id: crypto.randomUUID(), status: 'in_progress' }),
      createTicket({ id: crypto.randomUUID(), priority: 'high' }),
      createTicket({ id: crypto.randomUUID() }),
    ]);

    let cursor = '';
    const usedIDsSet = new Set();
    while (true) {
      const res = await request(app)
        .get('/tickets')
        .query({
          limit: 2,
          status: 'in_progress',
          priority: 'high',
          ...(cursor && { cursor }),
        })
        .expect(200);

      const { data, meta } = res.body;
      (data as ITicket[]).forEach(({ id, status, priority }) => {
        expect(usedIDsSet.has(id)).toBeFalsy();
        expect(status).toEqual('in_progress');
        expect(priority).toEqual('high');

        usedIDsSet.add(id);
      });

      if (!meta.nextCursor) {
        break;
      }

      cursor = meta.nextCursor;
    }

    expect(usedIDsSet.size).toEqual(5);
  });

  it('returns 400 for broken cursor', async () => {
    const res = await request(app)
      .get('/tickets')
      .query({ cursor: 'abc' })
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'cursor' }],
    });
  });

  it('returns 400 for repeating filter', async () => {
    const res = await request(app)
      .get('/tickets')
      .query('status=open&status=closed')
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'status' }],
    });
  });

  it('returns 200 with proper comments counter value', async () => {
    const [_t1, t2] = await generateTickets(2);
    await Promise.all([ createComment(t2.id, 'Test comment 1'),  createComment(t2.id, 'Test comment 2')]);

    const res = await request(app)
      .get('/tickets')
      .expect(200);

    expect(res.body.data[0].commentsCount).toEqual(2);
    expect(res.body.data[1].commentsCount).toEqual(0);
  });
});

describe('POST /tickets', () => {
  it('creates a ticket, using default values', async () => {
    const body: Partial<ITicket> = {
      title: 'Test ticket',
      description: 'My test ticket',
    };

    const res = await request(app)
      .post('/tickets')
      .send(body)
      .expect(201);

    expect(res.body.data).toMatchObject({
      ...body,
      id: expect.any(String),
      status: 'open',
      priority: 'medium',
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });

    expect(res.headers.location).toBe(`/tickets/${res.body.data.id}`);

    const { rows } = await pool.query('SELECT title FROM tickets WHERE id = $1', [res.body.data.id]);
    expect(rows).toEqual([{ title: 'Test ticket' }]);
  });

  it('creates a ticket, using passed values', async () => {
    const body: Partial<ITicket> = {
      title: 'Test ticket',
      description: 'My test ticket',
      priority: 'high',
    };

    const res = await request(app)
      .post('/tickets')
      .send(body)
      .expect(201);

    expect(res.body.data).toMatchObject({
      ...body,
      id: expect.any(String),
      status: 'open',
      priority: 'high',
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });

    expect(res.headers.location).toBe(`/tickets/${res.body.data.id}`);

    const { rows } = await pool.query('SELECT title FROM tickets WHERE id = $1', [res.body.data.id]);
    expect(rows).toEqual([{ title: 'Test ticket' }]);
  });

  it('returns 400 with the field name for a blank title and saves nothing', async () => {
    const res = await request(app)
      .post('/tickets')
      .send({ description: 'Test' })
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'title' }],
    });

    const { rows } = await pool.query('SELECT count(*)::int as amount FROM tickets');
    expect(rows[0].amount).toBe(0);
  });

  it('returns 400 with the field name for invalid priority and saves nothing', async () => {
    const res = await request(app)
      .post('/tickets')
      .send({ title: 'Test', description: 'Test', priority: 'Test' })
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'priority' }],
    });

    const { rows } = await pool.query('SELECT count(*)::int as amount FROM tickets');
    expect(rows[0].amount).toBe(0);
  });

  it('returns 400 for invalid payload body', async () => {
    const res = await request(app)
      .post('/tickets')
      .set('Content-Type', 'application/json')
      .send('{"title":')
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'INVALID_JSON',
    });

    const { rows } = await pool.query('SELECT count(*)::int as amount FROM tickets');
    expect(rows[0].amount).toBe(0);
  });
});

describe('GET /tickets/:id', () => {
  it('returns 200 with passed ID and database has record', async () => {
    const id = crypto.randomUUID();
    await createTicket({ id });

    const res = await request(app)
      .get(`/tickets/${id}`)
      .expect(200);

    expect(res.body.data.id).toBe(id);

    const { rows } = await pool.query('SELECT id FROM tickets WHERE id = $1', [id]);
    expect(rows[0].id).toBe(id);
  });

  it('returns 404 for unexisting ID', async () => {
    const res = await request(app)
      .get(`/tickets/${crypto.randomUUID()}`)
      .expect(404);

    expect(res.body.error).toMatchObject({
      code: 'TICKET_NOT_FOUND',
    });
  });

  it('returns 404 for invalid ID', async () => {
    const res = await request(app)
      .get('/tickets/abc')
      .expect(404);

    expect(res.body.error).toMatchObject({
      code: 'TICKET_NOT_FOUND',
    });
  });
});

describe('PUT /tickets/:id', () => {
  it('returns 200 for valid payload', async () => {
    const ticket = await createTicket();
    const updatedTitle = 'Updated title';

    const res = await request(app)
      .put(`/tickets/${ticket.id}`)
      .send({ ...ticket, title: updatedTitle } satisfies ITicket)
      .expect(200);

    expect(res.body.data.title).toBe(updatedTitle);

    const { rows } = await pool.query('SELECT title FROM tickets WHERE id = $1', [ticket.id]);
    expect(rows[0].title).toBe(updatedTitle);
  });

  it('returns 400 for invalid payload', async () => {
    const ticket = await createTicket();

    const res = await request(app)
      .put(`/tickets/${ticket.id}`)
      .send({ ...ticket, title: 123 })
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'title' }],
    });

    // change is not applied
    const { rows } = await pool.query('SELECT title FROM tickets WHERE id = $1', [ticket.id]);
    expect(rows[0].title).toBe(ticket.title);
  });

  it('returns 404 for unknown ticket', async () => {
    const res = await request(app)
      .put(`/tickets/${crypto.randomUUID()}`)
      .send({
        title: 'Test',
        description: 'Test description',
        status: 'in_progress',
        priority: 'medium',
      } satisfies TUpdateTicketData)
      .expect(404);

    expect(res.body.error).toMatchObject({
      code: 'TICKET_NOT_FOUND',
    });
  });
});

describe('DELETE /tickets/:id', () => {
  it('returns 204 for existing ticket', async () => {
    const { id } = await createTicket();

    await request(app)
      .delete(`/tickets/${id}`)
      .expect(204);

    const { rowCount } = await pool.query('SELECT id FROM tickets WHERE id = $1', [id]);
    expect(rowCount).toBe(0);
  });

  it('returns 204 and removes related comments', async () => {
    const { id } = await createTicket();
    const { id: commentID } = await createComment(id, 'Test comment');

    const createdComment = await pool.query('SELECT body FROM ticket_comments WHERE id = $1', [commentID]);
    expect(createdComment.rows[0].body).toEqual('Test comment');

    await request(app)
      .delete(`/tickets/${id}`)
      .expect(204);

    const { rowCount: ticketsRowCount } = await pool.query('SELECT id FROM tickets WHERE id = $1', [id]);
    expect(ticketsRowCount).toBe(0);

    const { rowCount: commentsRowCount } = await pool.query('SELECT id FROM ticket_comments WHERE id = $1', [commentID]);
    expect(commentsRowCount).toBe(0);
  });

  it('returns 404 for unexisting ticket', async () => {
    const res = await request(app)
      .delete(`/tickets/${crypto.randomUUID()}`)
      .expect(404);

    expect(res.body.error).toMatchObject({
      code: 'TICKET_NOT_FOUND',
    });
  });
});
