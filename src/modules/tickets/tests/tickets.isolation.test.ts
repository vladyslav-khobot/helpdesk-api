import type { Response } from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { pool } from '#db/pool.ts';
import { loginAs } from '#tests/auth.ts';
import type { TAgent } from '#tests/auth.ts';
import { addMember, createComment, createTeam, createTicket, createUser } from '#tests/factories.ts';

// Anna owns team A and is logged in. Team B belongs to Bob, Anna is not in it.
// Most attacks use Anna's own team in the URL and a ticket of team B: the team check passes,
// so only `AND team_id = ...` in the query can stop the request.
let anna: TAgent;
let teamA: string;
let teamB: string;

beforeEach(async () => {
  const login = await loginAs({ email: 'anna@example.com' });
  anna = login.agent;

  const bob = await createUser({ email: 'bob@example.com' });

  teamA = (await createTeam('Team A')).id;
  teamB = (await createTeam('Team B')).id;

  await addMember(teamA, login.user.id, 'owner');
  await addMember(teamB, bob.id, 'owner');
});

const countTickets = async (teamId: string) => {
  const { rows } = await pool.query<{ amount: number }>(
    'SELECT count(*)::int AS amount FROM tickets WHERE team_id = $1',
    [teamId],
  );

  return rows[0].amount;
};

describe('Team tickets: a team the user is not in', () => {
  it('returns 404 TEAM_NOT_FOUND for the tickets list of a foreign team', async () => {
    await createTicket(teamB);

    const res = await anna
      .get(`/teams/${teamB}/tickets`)
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TEAM_NOT_FOUND' });
  });

  it('returns 404 TEAM_NOT_FOUND for a ticket of a foreign team in its own URL', async () => {
    const ticket = await createTicket(teamB);

    const res = await anna
      .get(`/teams/${teamB}/tickets/${ticket.id}`)
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TEAM_NOT_FOUND' });
  });

  it('returns 404 TEAM_NOT_FOUND and creates nothing when posting a ticket to a foreign team', async () => {
    const res = await anna
      .post(`/teams/${teamB}/tickets`)
      .send({ title: 'Spam', description: 'Spam' })
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TEAM_NOT_FOUND' });
    expect(await countTickets(teamB)).toBe(0);
  });
});

describe('Team tickets: own team in the URL, foreign ticket id', () => {
  it('GET returns 404 TICKET_NOT_FOUND', async () => {
    const ticket = await createTicket(teamB);

    const res = await anna
      .get(`/teams/${teamA}/tickets/${ticket.id}`)
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TICKET_NOT_FOUND' });
  });

  it('PUT returns 404 TICKET_NOT_FOUND and does not change the ticket', async () => {
    const ticket = await createTicket(teamB, { title: 'Original' });

    const res = await anna
      .put(`/teams/${teamA}/tickets/${ticket.id}`)
      .send({ title: 'Hacked', description: 'Hacked', status: 'closed', priority: 'low', assigneeId: null })
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TICKET_NOT_FOUND' });

    const { rows } = await pool.query('SELECT title, team_id FROM tickets WHERE id = $1', [ticket.id]);
    expect(rows[0]).toEqual({ title: 'Original', team_id: teamB });
  });

  it('DELETE returns 404 TICKET_NOT_FOUND and keeps the ticket', async () => {
    const ticket = await createTicket(teamB);

    const res = await anna
      .delete(`/teams/${teamA}/tickets/${ticket.id}`)
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TICKET_NOT_FOUND' });
    expect(await countTickets(teamB)).toBe(1);
  });

  it('GET comments returns 404 TICKET_NOT_FOUND', async () => {
    const ticket = await createTicket(teamB);
    await createComment(ticket.id, 'Secret');

    const res = await anna
      .get(`/teams/${teamA}/tickets/${ticket.id}/comments`)
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TICKET_NOT_FOUND' });
  });

  it('POST comment returns 404 TICKET_NOT_FOUND and saves no comment', async () => {
    const ticket = await createTicket(teamB);

    const res = await anna
      .post(`/teams/${teamA}/tickets/${ticket.id}/comments`)
      .send({ body: 'Injected' })
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TICKET_NOT_FOUND' });

    const { rowCount } = await pool.query('SELECT id FROM ticket_comments WHERE ticket_id = $1', [ticket.id]);
    expect(rowCount).toBe(0);
  });

  it('DELETE comment returns 404 TICKET_NOT_FOUND and keeps the comment', async () => {
    const ticket = await createTicket(teamB);
    const comment = await createComment(ticket.id, 'Secret');

    const res = await anna
      .delete(`/teams/${teamA}/tickets/${ticket.id}/comments/${comment.id}`)
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TICKET_NOT_FOUND' });

    const { rowCount } = await pool.query('SELECT id FROM ticket_comments WHERE id = $1', [comment.id]);
    expect(rowCount).toBe(1);
  });

  it('DELETE comment returns 404 TICKET_COMMENT_NOT_FOUND for own ticket and a foreign comment id', async () => {
    const ownTicket = await createTicket(teamA);
    const foreignComment = await createComment((await createTicket(teamB)).id, 'Secret');

    const res = await anna
      .delete(`/teams/${teamA}/tickets/${ownTicket.id}/comments/${foreignComment.id}`)
      .expect(404);

    expect(res.body.error).toMatchObject({ code: 'TICKET_COMMENT_NOT_FOUND' });

    const { rowCount } = await pool.query('SELECT id FROM ticket_comments WHERE id = $1', [foreignComment.id]);
    expect(rowCount).toBe(1);
  });
});

describe('Team tickets: list and create stay inside the team', () => {
  it('lists only tickets of the team from the URL', async () => {
    const own = await Promise.all([createTicket(teamA), createTicket(teamA)]);
    await Promise.all([createTicket(teamB), createTicket(teamB), createTicket(teamB)]);

    const res = await anna
      .get(`/teams/${teamA}/tickets`)
      .expect(200);

    const ids = res.body.data.map((ticket: { id: string }) => ticket.id);
    expect(ids.sort()).toEqual(own.map(ticket => ticket.id).sort());
    expect(res.body.data.every((ticket: { teamId: string }) => ticket.teamId === teamA)).toBe(true);
  });

  it('keeps cursor pages inside the team when tickets of two teams are mixed in time', async () => {
    // A and B tickets alternate by created_at, so a query without team_id would mix them on every page
    for (let i = 0; i < 6; i++) {
      await createTicket(i % 2 ? teamB : teamA, { createdAt: new Date(Date.UTC(2026, 0, 1, 10, 0, i)) });
    }

    const seen: string[] = [];
    let cursor: string | null = null;

    do {
      const res: Response = await anna
        .get(`/teams/${teamA}/tickets`)
        .query({ limit: 2, ...(cursor ? { cursor } : {}) })
        .expect(200);

      seen.push(...res.body.data.map((ticket: { teamId: string }) => ticket.teamId));
      cursor = res.body.meta.nextCursor;
    } while (cursor);

    expect(seen).toEqual([teamA, teamA, teamA]);
  });

  it('creates a ticket in the team from the URL and returns teamId', async () => {
    const res = await anna
      .post(`/teams/${teamA}/tickets`)
      .send({ title: 'Ticket', description: 'Ticket' })
      .expect(201);

    expect(res.body.data.teamId).toBe(teamA);
  });

  it('ignores teamId in the body and creates the ticket in the team from the URL', async () => {
    const res = await anna
      .post(`/teams/${teamA}/tickets`)
      .send({ title: 'Ticket', description: 'Ticket', teamId: teamB })
      .expect(201);

    expect(res.body.data.teamId).toBe(teamA);
    expect(await countTickets(teamB)).toBe(0);
  });

  it('ignores teamId in the PUT body and keeps the ticket in its team', async () => {
    const ticket = await createTicket(teamA);

    const res = await anna
      .put(`/teams/${teamA}/tickets/${ticket.id}`)
      .send({ title: 'Moved?', description: 'Moved?', status: 'open', priority: 'low', assigneeId: null, teamId: teamB })
      .expect(200);

    expect(res.body.data.teamId).toBe(teamA);
    expect(await countTickets(teamB)).toBe(0);
  });

  it('removes team tickets and their comments when the team is deleted', async () => {
    const ticket = await createTicket(teamA);
    await createComment(ticket.id, 'Comment');

    await anna
      .delete(`/teams/${teamA}`)
      .expect(204);

    expect(await countTickets(teamA)).toBe(0);

    const { rowCount } = await pool.query('SELECT id FROM ticket_comments WHERE ticket_id = $1', [ticket.id]);
    expect(rowCount).toBe(0);
  });
});

describe('Team tickets: member permissions', () => {
  let member: TAgent;

  beforeEach(async () => {
    const login = await loginAs({ email: 'mike@example.com' });
    member = login.agent;
    await addMember(teamA, login.user.id, 'member');
  });

  it('lets a member create, read and update tickets', async () => {
    const created = await member
      .post(`/teams/${teamA}/tickets`)
      .send({ title: 'By member', description: 'By member' })
      .expect(201);

    const id = created.body.data.id;

    await member
      .get(`/teams/${teamA}/tickets/${id}`)
      .expect(200);

    const updated = await member
      .put(`/teams/${teamA}/tickets/${id}`)
      .send({ title: 'Updated', description: 'Updated', status: 'in_progress', priority: 'high', assigneeId: null })
      .expect(200);

    expect(updated.body.data).toMatchObject({ title: 'Updated', teamId: teamA });
  });

  it('lets a member write and delete comments', async () => {
    const ticket = await createTicket(teamA);

    const created = await member
      .post(`/teams/${teamA}/tickets/${ticket.id}/comments`)
      .send({ body: 'By member' })
      .expect(201);

    await member
      .delete(`/teams/${teamA}/tickets/${ticket.id}/comments/${created.body.data.id}`)
      .expect(204);
  });

  it('returns 403 FORBIDDEN and keeps the ticket when a member deletes it', async () => {
    const ticket = await createTicket(teamA);

    const res = await member
      .delete(`/teams/${teamA}/tickets/${ticket.id}`)
      .expect(403);

    expect(res.body.error).toMatchObject({ code: 'FORBIDDEN' });
    expect(await countTickets(teamA)).toBe(1);
  });

  it('lets the owner delete a ticket created by a member', async () => {
    const ticket = await createTicket(teamA);

    await anna
      .delete(`/teams/${teamA}/tickets/${ticket.id}`)
      .expect(204);

    expect(await countTickets(teamA)).toBe(0);
  });
});
