import { beforeEach, describe, expect, it } from 'vitest';

import { pool } from '#db/pool.ts';
import { loginAs } from '#tests/auth.ts';
import type { TAgent } from '#tests/auth.ts';
import { addMember, createComment, createTeam, createTicket } from '#tests/factories.ts';

// comments live inside a team ticket: every test runs as the logged-in owner of one team
let agent: TAgent;
let teamId: string;
let base: string;

beforeEach(async () => {
  const login = await loginAs();
  agent = login.agent;

  teamId = (await createTeam()).id;
  await addMember(teamId, login.user.id, 'owner');

  base = `/teams/${teamId}/tickets`;
});

describe('GET /teams/:teamId/tickets/:ticketId/comments', () => {
  it('returns 200 with rows for existing ticket comments', async () => {
    const ticket = await createTicket(teamId);
    const comment = await createComment(ticket.id, 'Test comment');

    const res = await agent
      .get(`${base}/${ticket.id}/comments`)
      .expect(200);

    expect(res.body.data[0].id).toBe(comment.id);

    const { rows } = await pool.query('SELECT id FROM ticket_comments WHERE id = $1', [comment.id]);
    expect(rows[0].id).toBe(comment.id);
  });

  it('returns 200 without rows for existing ticket without comments', async () => {
    const ticket = await createTicket(teamId);
    const res = await agent
      .get(`${base}/${ticket.id}/comments`)
      .expect(200);

    expect(res.body.data.length).toBe(0);
  });

  it('returns 404 for non-existing ticket', async () => {
    const res = await agent
      .get(`${base}/${crypto.randomUUID()}/comments`)
      .expect(404);

    expect(res.body.error).toMatchObject({
      code: 'TICKET_NOT_FOUND',
    });
  });
});

describe('POST /teams/:teamId/tickets/:ticketId/comments', () => {
  it('returns 201 for valid ticket and payload', async () => {
    const ticket = await createTicket(teamId, { updatedAt: new Date('2020-01-01T00:00:00Z') });
    const res = await agent
      .post(`${base}/${ticket.id}/comments`)
      .send({ body: 'Test comment' })
      .expect(201);

    expect(res.body.data.ticketId).toBe(ticket.id);

    const { rows } = await pool.query('SELECT id, ticket_id FROM ticket_comments WHERE id = $1', [res.body.data.id]);
    expect(rows[0].id).toBe(res.body.data.id);
    expect(rows[0].ticket_id).toBe(ticket.id);

    // ticket was updated
    const { rows: tickets } = await pool.query('SELECT updated_at FROM tickets WHERE id = $1', [ticket.id]);
    expect(tickets[0].updated_at).not.toEqual(ticket.updatedAt);
  });

  it('returns 400 for empty body', async () => {
    const ticket = await createTicket(teamId);
    const res = await agent
      .post(`${base}/${ticket.id}/comments`)
      .send({ body: '' })
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'body' }],
    });
  });

  it('returns 404 for non existing ticket', async () => {
    const res = await agent
      .post(`${base}/${crypto.randomUUID()}/comments`)
      .send({ body: 'Test' })
      .expect(404);

    expect(res.body.error).toMatchObject({
      code: 'TICKET_NOT_FOUND',
    });
  });
});

describe('DELETE /teams/:teamId/tickets/:ticketId/comments/:commentId', () => {
  it('returns 204 for valid ID', async () => {
    const ticket = await createTicket(teamId);
    const comment = await createComment(ticket.id, 'Test');

    const { rowCount } = await pool.query('SELECT * FROM ticket_comments WHERE id = $1', [comment.id]);
    expect(rowCount).toBe(1);

    await agent
      .delete(`${base}/${ticket.id}/comments/${comment.id}`)
      .expect(204);

    const { rowCount: rowCountAfterDeletion } = await pool.query('SELECT * FROM ticket_comments WHERE id = $1', [comment.id]);
    expect(rowCountAfterDeletion).toBe(0);
  });

  it('returns 404 for another ticket ID', async () => {
    const [t1, t2] = await Promise.all([createTicket(teamId), createTicket(teamId)]);
    const comment = await createComment(t1.id, 'Test comment 1');

    const { rowCount } = await pool.query('SELECT * FROM ticket_comments WHERE id = $1', [comment.id]);
    expect(rowCount).toBe(1);

    const res = await agent
      .delete(`${base}/${t2.id}/comments/${comment.id}`)
      .expect(404);

    expect(res.body.error).toMatchObject({
      code: 'TICKET_COMMENT_NOT_FOUND',
    });

    const { rowCount: rowCountAfterDeletion } = await pool.query('SELECT * FROM ticket_comments WHERE id = $1', [comment.id]);
    expect(rowCountAfterDeletion).toBe(1);
  });
});
