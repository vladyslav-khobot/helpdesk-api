import type { Response } from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { pool } from '#db/pool.ts';
import { loginAs } from '#tests/auth.ts';
import type { TAgent } from '#tests/auth.ts';
import { addMember, createComment, createTeam, createTicket, createUser } from '#tests/factories.ts';

// Anna owns team A, Mike is a member of team A. Bob owns team B and is not in team A.
let anna: TAgent;
let annaId: string;
let mike: TAgent;
let mikeId: string;
let bobId: string;
let teamA: string;
let base: string;

beforeEach(async () => {
  const annaLogin = await loginAs({ email: 'anna@example.com' });
  anna = annaLogin.agent;
  annaId = annaLogin.user.id;

  const mikeLogin = await loginAs({ email: 'mike@example.com' });
  mike = mikeLogin.agent;
  mikeId = mikeLogin.user.id;

  bobId = (await createUser({ email: 'bob@example.com' })).id;

  teamA = (await createTeam('Team A')).id;
  const teamB = (await createTeam('Team B')).id;

  await addMember(teamA, annaId, 'owner');
  await addMember(teamA, mikeId, 'member');
  await addMember(teamB, bobId, 'owner');

  base = `/teams/${teamA}/tickets`;
});

const getTicketRow = async (id: string) => {
  const { rows } = await pool.query<{ author_id: string | null; assignee_id: string | null }>(
    'SELECT author_id, assignee_id FROM tickets WHERE id = $1',
    [id],
  );

  return rows[0];
};

const fullTicket = (assigneeId: string | null) => ({
  title: 'Title',
  description: 'Description',
  status: 'open',
  priority: 'medium',
  assigneeId,
});

describe('Ticket author', () => {
  it('sets authorId to the current user and assigneeId to null by default', async () => {
    const res = await mike
      .post(base)
      .send({ title: 'Ticket', description: 'Ticket' })
      .expect(201);

    expect(res.body.data).toMatchObject({ authorId: mikeId, assigneeId: null });
  });

  it('ignores authorId in the POST body', async () => {
    const res = await mike
      .post(base)
      .send({ title: 'Ticket', description: 'Ticket', authorId: annaId })
      .expect(201);

    expect(res.body.data.authorId).toBe(mikeId);
  });

  it('keeps the author when another user updates the ticket', async () => {
    const ticket = await createTicket(teamA, { authorId: mikeId });

    const res = await anna
      .put(`${base}/${ticket.id}`)
      .send({ ...fullTicket(null), authorId: annaId })
      .expect(200);

    expect(res.body.data.authorId).toBe(mikeId);
    expect((await getTicketRow(ticket.id)).author_id).toBe(mikeId);
  });

  it('returns authorId and assigneeId in the ticket and in the list', async () => {
    const ticket = await createTicket(teamA, { authorId: annaId, assigneeId: mikeId });

    const one = await anna
      .get(`${base}/${ticket.id}`)
      .expect(200);

    expect(one.body.data).toMatchObject({ authorId: annaId, assigneeId: mikeId });

    const list = await anna
      .get(base)
      .expect(200);

    expect(list.body.data[0]).toMatchObject({ authorId: annaId, assigneeId: mikeId });
  });
});

describe('Ticket assignee: create', () => {
  it('assigns a team member', async () => {
    const res = await anna
      .post(base)
      .send({ title: 'Ticket', description: 'Ticket', assigneeId: mikeId })
      .expect(201);

    expect(res.body.data.assigneeId).toBe(mikeId);
  });

  it('accepts an explicit null assignee', async () => {
    const res = await anna
      .post(base)
      .send({ title: 'Ticket', description: 'Ticket', assigneeId: null })
      .expect(201);

    expect(res.body.data.assigneeId).toBeNull();
  });

  it('returns 422 ASSIGNEE_NOT_MEMBER and creates nothing for a user of another team', async () => {
    const res = await anna
      .post(base)
      .send({ title: 'Ticket', description: 'Ticket', assigneeId: bobId })
      .expect(422);

    expect(res.body.error).toMatchObject({ code: 'ASSIGNEE_NOT_MEMBER' });

    const { rowCount } = await pool.query('SELECT id FROM tickets');
    expect(rowCount).toBe(0);
  });

  it('returns 422 ASSIGNEE_NOT_MEMBER for an unknown user id', async () => {
    const res = await anna
      .post(base)
      .send({ title: 'Ticket', description: 'Ticket', assigneeId: crypto.randomUUID() })
      .expect(422);

    expect(res.body.error).toMatchObject({ code: 'ASSIGNEE_NOT_MEMBER' });
  });

  it('returns 400 with the field name for an invalid assigneeId', async () => {
    const res = await anna
      .post(base)
      .send({ title: 'Ticket', description: 'Ticket', assigneeId: 'abc' })
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'assigneeId' }],
    });
  });
});

describe('Ticket assignee: update', () => {
  it('assigns a team member', async () => {
    const ticket = await createTicket(teamA);

    const res = await anna
      .put(`${base}/${ticket.id}`)
      .send(fullTicket(mikeId))
      .expect(200);

    expect(res.body.data.assigneeId).toBe(mikeId);
    expect((await getTicketRow(ticket.id)).assignee_id).toBe(mikeId);
  });

  it('removes the assignee with null', async () => {
    const ticket = await createTicket(teamA, { assigneeId: mikeId });

    const res = await anna
      .put(`${base}/${ticket.id}`)
      .send(fullTicket(null))
      .expect(200);

    expect(res.body.data.assigneeId).toBeNull();
    expect((await getTicketRow(ticket.id)).assignee_id).toBeNull();
  });

  it('returns 400 when assigneeId is missing, because PUT replaces the whole ticket', async () => {
    const ticket = await createTicket(teamA, { assigneeId: mikeId });
    const { assigneeId: _, ...body } = fullTicket(null);

    const res = await anna
      .put(`${base}/${ticket.id}`)
      .send(body)
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'assigneeId' }],
    });
    expect((await getTicketRow(ticket.id)).assignee_id).toBe(mikeId);
  });

  it('returns 422 ASSIGNEE_NOT_MEMBER and keeps the old assignee for a user of another team', async () => {
    const ticket = await createTicket(teamA, { assigneeId: mikeId });

    const res = await anna
      .put(`${base}/${ticket.id}`)
      .send(fullTicket(bobId))
      .expect(422);

    expect(res.body.error).toMatchObject({ code: 'ASSIGNEE_NOT_MEMBER' });
    expect((await getTicketRow(ticket.id)).assignee_id).toBe(mikeId);
  });

  it('returns 404 TICKET_NOT_FOUND, not 422, for an unknown ticket with a foreign assignee', async () => {
    const res = await anna
      .put(`${base}/${crypto.randomUUID()}`)
      .send(fullTicket(bobId))
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TICKET_NOT_FOUND' });
  });
});

describe('Ticket assignee: when people leave', () => {
  it('unassigns tickets of a member removed from the team and keeps the tickets', async () => {
    const ticket = await createTicket(teamA, { authorId: mikeId, assigneeId: mikeId });

    await anna
      .delete(`/teams/${teamA}/members/${mikeId}`)
      .expect(204);

    // assignee is gone with the membership, the author stays: authorship is history
    expect(await getTicketRow(ticket.id)).toEqual({ author_id: mikeId, assignee_id: null });
  });

  it('unassigns tickets of a member who leaves the team', async () => {
    const ticket = await createTicket(teamA, { assigneeId: mikeId });

    await mike
      .delete(`/teams/${teamA}/members/${mikeId}`)
      .expect(204);

    expect((await getTicketRow(ticket.id)).assignee_id).toBeNull();
  });

  it('keeps other assignees when one member is removed', async () => {
    const annaTicket = await createTicket(teamA, { assigneeId: annaId });
    await createTicket(teamA, { assigneeId: mikeId });

    await anna
      .delete(`/teams/${teamA}/members/${mikeId}`)
      .expect(204);

    expect((await getTicketRow(annaTicket.id)).assignee_id).toBe(annaId);
  });

  it('clears author and assignee of a deleted user and keeps the ticket', async () => {
    const ticket = await createTicket(teamA, { authorId: mikeId, assigneeId: mikeId });

    await pool.query('DELETE FROM users WHERE id = $1', [mikeId]);

    expect(await getTicketRow(ticket.id)).toEqual({ author_id: null, assignee_id: null });
  });
});

describe('Ticket assignee: list filter', () => {
  const ids = (res: Response) => res.body.data.map((ticket: { id: string }) => ticket.id).sort();

  let annaTicket: string;
  let mikeTickets: string[];
  let freeTicket: string;

  beforeEach(async () => {
    annaTicket = (await createTicket(teamA, { assigneeId: annaId })).id;
    mikeTickets = [
      (await createTicket(teamA, { assigneeId: mikeId })).id,
      (await createTicket(teamA, { assigneeId: mikeId })).id,
    ].sort();
    freeTicket = (await createTicket(teamA)).id;
  });

  it('returns tickets of the current user for assignee=me', async () => {
    expect(ids(await mike.get(base).query({ assignee: 'me' }).expect(200))).toEqual(mikeTickets);
    expect(ids(await anna.get(base).query({ assignee: 'me' }).expect(200))).toEqual([annaTicket]);
  });

  it('returns tickets without an assignee for assignee=none', async () => {
    expect(ids(await anna.get(base).query({ assignee: 'none' }).expect(200))).toEqual([freeTicket]);
  });

  it('returns tickets of the passed user id', async () => {
    expect(ids(await anna.get(base).query({ assignee: mikeId }).expect(200))).toEqual(mikeTickets);
  });

  it('returns all tickets without the filter', async () => {
    const res = await anna.get(base).expect(200);
    expect(res.body.data).toHaveLength(4);
  });

  it('combines the assignee filter with status', async () => {
    const closed = await createTicket(teamA, { assigneeId: mikeId, status: 'closed' });

    const res = await anna
      .get(base)
      .query({ assignee: mikeId, status: 'closed' })
      .expect(200);

    expect(ids(res)).toEqual([closed.id]);
  });

  it('keeps the filter on every cursor page', async () => {
    const seen: (string | null)[] = [];
    let cursor: string | null = null;

    do {
      const res: Response = await anna
        .get(base)
        .query({ assignee: mikeId, limit: 1, ...(cursor ? { cursor } : {}) })
        .expect(200);

      seen.push(...res.body.data.map((ticket: { assigneeId: string | null }) => ticket.assigneeId));
      cursor = res.body.meta.nextCursor;
    } while (cursor);

    expect(seen).toEqual([mikeId, mikeId]);
  });

  it('returns 400 with the field name for an invalid assignee', async () => {
    const res = await anna
      .get(base)
      .query({ assignee: 'nobody' })
      .expect(400);

    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [{ field: 'assignee' }],
    });
  });
});

describe('Comment author', () => {
  it('returns the author of a new comment', async () => {
    const ticket = await createTicket(teamA);

    const res = await mike
      .post(`${base}/${ticket.id}/comments`)
      .send({ body: 'Hello' })
      .expect(201);

    expect(res.body.data.author).toEqual({ id: mikeId, email: 'mike@example.com' });

    const { rows } = await pool.query('SELECT author_id FROM ticket_comments WHERE id = $1', [res.body.data.id]);
    expect(rows[0].author_id).toBe(mikeId);
  });

  it('ignores author fields in the POST body', async () => {
    const ticket = await createTicket(teamA);

    const res = await mike
      .post(`${base}/${ticket.id}/comments`)
      .send({ body: 'Hello', authorId: annaId, author: { id: annaId } })
      .expect(201);

    expect(res.body.data.author.id).toBe(mikeId);
  });

  it('returns authors in the list and keeps comments of a deleted user with author null', async () => {
    const ticket = await createTicket(teamA);
    await createComment(ticket.id, 'By Mike', mikeId);
    await pool.query('DELETE FROM users WHERE id = $1', [mikeId]);
    await createComment(ticket.id, 'By Anna', annaId);

    const res = await anna
      .get(`${base}/${ticket.id}/comments`)
      .expect(200);

    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0]).toMatchObject({ body: 'By Mike', author: null });
    expect(res.body.data[1]).toMatchObject({ body: 'By Anna', author: { id: annaId, email: 'anna@example.com' } });
  });
});

describe('Comment delete permissions', () => {
  let ticketId: string;

  beforeEach(async () => {
    ticketId = (await createTicket(teamA)).id;
  });

  const commentExists = async (id: string) => {
    const { rowCount } = await pool.query('SELECT id FROM ticket_comments WHERE id = $1', [id]);
    return rowCount === 1;
  };

  it('lets a member delete their own comment', async () => {
    const comment = await createComment(ticketId, 'Mine', mikeId);

    await mike
      .delete(`${base}/${ticketId}/comments/${comment.id}`)
      .expect(204);

    expect(await commentExists(comment.id)).toBe(false);
  });

  it('returns 403 FORBIDDEN and keeps the comment when a member deletes a comment of another user', async () => {
    const comment = await createComment(ticketId, 'By Anna', annaId);

    const res = await mike
      .delete(`${base}/${ticketId}/comments/${comment.id}`)
      .expect(403);

    expect(res.body.error).toMatchObject({ code: 'FORBIDDEN' });
    expect(await commentExists(comment.id)).toBe(true);
  });

  it('returns 403 when a member deletes a comment of a deleted user', async () => {
    const comment = await createComment(ticketId, 'Orphan');

    await mike
      .delete(`${base}/${ticketId}/comments/${comment.id}`)
      .expect(403);

    expect(await commentExists(comment.id)).toBe(true);
  });

  it('lets the owner delete a comment of a member', async () => {
    const comment = await createComment(ticketId, 'By Mike', mikeId);

    await anna
      .delete(`${base}/${ticketId}/comments/${comment.id}`)
      .expect(204);

    expect(await commentExists(comment.id)).toBe(false);
  });

  it('lets the owner delete a comment of a deleted user', async () => {
    const comment = await createComment(ticketId, 'Orphan');

    await anna
      .delete(`${base}/${ticketId}/comments/${comment.id}`)
      .expect(204);
  });

  it('returns 404 TICKET_COMMENT_NOT_FOUND, not 403, for an unknown comment', async () => {
    const res = await mike
      .delete(`${base}/${ticketId}/comments/${crypto.randomUUID()}`)
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TICKET_COMMENT_NOT_FOUND' });
  });

  it('returns 404 TICKET_COMMENT_NOT_FOUND for an invalid comment id', async () => {
    const res = await mike
      .delete(`${base}/${ticketId}/comments/abc`)
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TICKET_COMMENT_NOT_FOUND' });
  });
});
