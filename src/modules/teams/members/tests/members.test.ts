import crypto from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '#app.ts';
import { pool } from '#db/pool.ts';
import { loginAs } from '#tests/auth.ts';
import { addMember, createTeam, createUser } from '#tests/factories.ts';

const ANNA = 'anna@example.com';
const BOB = 'bob@example.com';
const CARL = 'carl@example.com';

const getRole = async (teamId: string, userId: string) => {
  const { rows } = await pool.query<{ role: string }>(
    'SELECT role FROM team_members WHERE team_id = $1 AND user_id = $2',
    [teamId, userId],
  );
  return rows[0]?.role ?? null;
};

const countOwners = async (teamId: string) => {
  const { rows } = await pool.query<{ count: number }>(
    'SELECT count(*)::int AS count FROM team_members WHERE team_id = $1 AND role = \'owner\'',
    [teamId],
  );
  return rows[0].count;
};

// Anna is logged in and has `role` in a fresh team.
const setupTeam = async (role: 'owner' | 'member' = 'owner') => {
  const { agent, user: anna } = await loginAs({ email: ANNA });
  const team = await createTeam();
  await addMember(team.id, anna.id, role);
  return { agent, anna, team };
};

describe('GET /teams/:teamId/members', () => {
  it('returns 200 with members: userId, email, role, joinedAt and no password data', async () => {
    const { agent, anna, team } = await setupTeam('member');
    const bob = await createUser({ email: BOB });
    await addMember(team.id, bob.id, 'owner');

    const res = await agent.get(`/teams/${team.id}/members`).expect(200);

    expect(res.body.data).toHaveLength(2);
    for (const member of res.body.data) {
      expect(Object.keys(member).sort()).toEqual(['email', 'joinedAt', 'role', 'userId']);
    }

    const byId = Object.fromEntries(
      res.body.data.map((m: { userId: string; email: string; role: string }) => [m.userId, `${m.email}:${m.role}`]),
    );
    expect(byId).toEqual({ [anna.id]: `${ANNA}:member`, [bob.id]: `${BOB}:owner` });
  });

  it('returns 404 TEAM_NOT_FOUND for a non-member', async () => {
    const { agent } = await loginAs({ email: ANNA });
    const bob = await createUser({ email: BOB });
    const team = await createTeam();
    await addMember(team.id, bob.id, 'owner');

    const res = await agent.get(`/teams/${team.id}/members`).expect(404);

    expect(res.body.error.code).toBe('TEAM_NOT_FOUND');
  });

  it('returns 404 TEAM_NOT_FOUND for a teamId that is not a uuid', async () => {
    const { agent } = await loginAs({ email: ANNA });

    const res = await agent.get('/teams/not-a-uuid/members').expect(404);

    expect(res.body.error.code).toBe('TEAM_NOT_FOUND');
  });

  it('returns 401 UNAUTHORIZED without a session', async () => {
    const team = await createTeam();

    const res = await request(app).get(`/teams/${team.id}/members`).expect(401);

    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('POST /teams/:teamId/members', () => {
  it('lets the owner add a user by email, role defaults to member', async () => {
    const { agent, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });

    const res = await agent
      .post(`/teams/${team.id}/members`)
      .send({ email: BOB })
      .expect(201);

    expect(res.body.data.userId).toBe(bob.id);
    expect(res.body.data.role).toBe('member');
    expect(await getRole(team.id, bob.id)).toBe('member');
  });

  it('adds a user with the given role', async () => {
    const { agent, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });

    await agent.post(`/teams/${team.id}/members`).send({ email: BOB, role: 'owner' }).expect(201);

    expect(await getRole(team.id, bob.id)).toBe('owner');
  });

  it('normalizes the email before the lookup', async () => {
    const { agent, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });

    await agent.post(`/teams/${team.id}/members`).send({ email: '  Bob@Example.COM ' }).expect(201);

    expect(await getRole(team.id, bob.id)).toBe('member');
  });

  it('returns 404 USER_NOT_FOUND for an unknown email', async () => {
    const { agent, team } = await setupTeam('owner');

    const res = await agent.post(`/teams/${team.id}/members`).send({ email: BOB }).expect(404);

    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });

  it('returns 409 ALREADY_MEMBER when the user is already in the team and keeps the role', async () => {
    const { agent, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });
    await addMember(team.id, bob.id, 'member');

    const res = await agent
      .post(`/teams/${team.id}/members`)
      .send({ email: BOB, role: 'owner' })
      .expect(409);

    expect(res.body.error.code).toBe('ALREADY_MEMBER');
    expect(await getRole(team.id, bob.id)).toBe('member');
  });

  it.each([
    ['missing email', {}],
    ['invalid email', { email: 'not-an-email' }],
    ['unknown role', { email: BOB, role: 'admin' }],
  ])('returns 400 VALIDATION_ERROR for %s', async (_title, body) => {
    const { agent, team } = await setupTeam('owner');
    await createUser({ email: BOB });

    const res = await agent.post(`/teams/${team.id}/members`).send(body).expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 403 FORBIDDEN for a member and adds nobody', async () => {
    const { agent, team } = await setupTeam('member');
    const bob = await createUser({ email: BOB });

    const res = await agent.post(`/teams/${team.id}/members`).send({ email: BOB }).expect(403);

    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(await getRole(team.id, bob.id)).toBeNull();
  });

  it('returns 404 TEAM_NOT_FOUND for a non-member and adds nobody', async () => {
    const { agent, user: anna } = await loginAs({ email: ANNA });
    const bob = await createUser({ email: BOB });
    const team = await createTeam();
    await addMember(team.id, bob.id, 'owner');

    const res = await agent.post(`/teams/${team.id}/members`).send({ email: ANNA }).expect(404);

    expect(res.body.error.code).toBe('TEAM_NOT_FOUND');
    expect(await getRole(team.id, anna.id)).toBeNull();
  });

  it('returns 401 UNAUTHORIZED without a session', async () => {
    const team = await createTeam();
    await createUser({ email: BOB });

    await request(app).post(`/teams/${team.id}/members`).send({ email: BOB }).expect(401);
  });
});

describe('PATCH /teams/:teamId/members/:userId', () => {
  it('lets the owner promote a member', async () => {
    const { agent, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });
    await addMember(team.id, bob.id, 'member');

    await agent.patch(`/teams/${team.id}/members/${bob.id}`).send({ role: 'owner' }).expect(200);

    expect(await getRole(team.id, bob.id)).toBe('owner');
  });

  it('lets the owner demote another owner when one owner stays', async () => {
    const { agent, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });
    await addMember(team.id, bob.id, 'owner');

    await agent.patch(`/teams/${team.id}/members/${bob.id}`).send({ role: 'member' }).expect(200);

    expect(await getRole(team.id, bob.id)).toBe('member');
  });

  it('lets the owner demote themselves when another owner exists', async () => {
    const { agent, anna, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });
    await addMember(team.id, bob.id, 'owner');

    await agent.patch(`/teams/${team.id}/members/${anna.id}`).send({ role: 'member' }).expect(200);

    expect(await getRole(team.id, anna.id)).toBe('member');
  });

  it('returns 409 LAST_OWNER when the last owner demotes themselves', async () => {
    const { agent, anna, team } = await setupTeam('owner');

    const res = await agent
      .patch(`/teams/${team.id}/members/${anna.id}`)
      .send({ role: 'member' })
      .expect(409);

    expect(res.body.error.code).toBe('LAST_OWNER');
    expect(await getRole(team.id, anna.id)).toBe('owner');
  });

  it('allows setting the same role for the last owner', async () => {
    const { agent, anna, team } = await setupTeam('owner');

    await agent.patch(`/teams/${team.id}/members/${anna.id}`).send({ role: 'owner' }).expect(200);
  });

  it('returns 404 MEMBER_NOT_FOUND for a user outside the team', async () => {
    const { agent, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });

    const res = await agent.patch(`/teams/${team.id}/members/${bob.id}`).send({ role: 'owner' }).expect(404);

    expect(res.body.error.code).toBe('MEMBER_NOT_FOUND');
  });

  it('returns 404 MEMBER_NOT_FOUND for a userId that is not a uuid', async () => {
    const { agent, team } = await setupTeam('owner');

    const res = await agent.patch(`/teams/${team.id}/members/not-a-uuid`).send({ role: 'owner' }).expect(404);

    expect(res.body.error.code).toBe('MEMBER_NOT_FOUND');
  });

  it.each([
    ['missing role', {}],
    ['unknown role', { role: 'admin' }],
  ])('returns 400 VALIDATION_ERROR for %s', async (_title, body) => {
    const { agent, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });
    await addMember(team.id, bob.id, 'member');

    const res = await agent.patch(`/teams/${team.id}/members/${bob.id}`).send(body).expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 403 FORBIDDEN for a member and keeps roles', async () => {
    const { agent, anna, team } = await setupTeam('member');
    const bob = await createUser({ email: BOB });
    await addMember(team.id, bob.id, 'owner');

    const res = await agent.patch(`/teams/${team.id}/members/${anna.id}`).send({ role: 'owner' }).expect(403);

    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(await getRole(team.id, anna.id)).toBe('member');
  });

  it('returns 404 TEAM_NOT_FOUND for a non-member', async () => {
    const { agent } = await loginAs({ email: ANNA });
    const bob = await createUser({ email: BOB });
    const team = await createTeam();
    await addMember(team.id, bob.id, 'owner');

    const res = await agent.patch(`/teams/${team.id}/members/${bob.id}`).send({ role: 'member' }).expect(404);

    expect(res.body.error.code).toBe('TEAM_NOT_FOUND');
    expect(await getRole(team.id, bob.id)).toBe('owner');
  });

  it('keeps one owner when two owners demote each other at the same time', async () => {
    // repeated: a race does not show up on every run
    for (let i = 0; i < 5; i++) {
      await pool.query('TRUNCATE users, teams, team_members, sessions, tickets, ticket_comments');

      const { agent: annaAgent, user: anna } = await loginAs({ email: ANNA });
      const { agent: bobAgent, user: bob } = await loginAs({ email: BOB });
      const team = await createTeam();
      await addMember(team.id, anna.id, 'owner');
      await addMember(team.id, bob.id, 'owner');

      const results = await Promise.all([
        annaAgent.patch(`/teams/${team.id}/members/${bob.id}`).send({ role: 'member' }),
        bobAgent.patch(`/teams/${team.id}/members/${anna.id}`).send({ role: 'member' }),
      ]);

      // the loser gets 409 LAST_OWNER, or 403 if it was already demoted before its request started
      const statuses = results.map((res) => res.status).sort();
      expect(statuses[0]).toBe(200);
      expect([403, 409]).toContain(statuses[1]);
      expect(await countOwners(team.id)).toBe(1);
    }
  });
});

describe('DELETE /teams/:teamId/members/:userId', () => {
  it('lets the owner remove a member', async () => {
    const { agent, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });
    await addMember(team.id, bob.id, 'member');

    await agent.delete(`/teams/${team.id}/members/${bob.id}`).expect(204);

    expect(await getRole(team.id, bob.id)).toBeNull();
  });

  it('lets a member leave the team', async () => {
    const { agent, anna, team } = await setupTeam('member');
    const bob = await createUser({ email: BOB });
    await addMember(team.id, bob.id, 'owner');

    await agent.delete(`/teams/${team.id}/members/${anna.id}`).expect(204);

    expect(await getRole(team.id, anna.id)).toBeNull();
  });

  it('lets an owner leave when another owner exists', async () => {
    const { agent, anna, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });
    await addMember(team.id, bob.id, 'owner');

    await agent.delete(`/teams/${team.id}/members/${anna.id}`).expect(204);

    expect(await getRole(team.id, anna.id)).toBeNull();
  });

  it('returns 409 LAST_OWNER when the last owner tries to leave', async () => {
    const { agent, anna, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });
    await addMember(team.id, bob.id, 'member');

    const res = await agent.delete(`/teams/${team.id}/members/${anna.id}`).expect(409);

    expect(res.body.error.code).toBe('LAST_OWNER');
    expect(await getRole(team.id, anna.id)).toBe('owner');
  });

  it('returns 403 FORBIDDEN when a member removes someone else', async () => {
    const { agent, team } = await setupTeam('member');
    const bob = await createUser({ email: BOB });
    const carl = await createUser({ email: CARL });
    await addMember(team.id, bob.id, 'owner');
    await addMember(team.id, carl.id, 'member');

    const res = await agent.delete(`/teams/${team.id}/members/${carl.id}`).expect(403);

    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(await getRole(team.id, carl.id)).toBe('member');
  });

  it('returns 404 MEMBER_NOT_FOUND for a user outside the team', async () => {
    const { agent, team } = await setupTeam('owner');
    const bob = await createUser({ email: BOB });

    const res = await agent.delete(`/teams/${team.id}/members/${bob.id}`).expect(404);

    expect(res.body.error.code).toBe('MEMBER_NOT_FOUND');
  });

  it('returns 404 MEMBER_NOT_FOUND for a random uuid', async () => {
    const { agent, team } = await setupTeam('owner');

    const res = await agent.delete(`/teams/${team.id}/members/${crypto.randomUUID()}`).expect(404);

    expect(res.body.error.code).toBe('MEMBER_NOT_FOUND');
  });

  it('returns 404 MEMBER_NOT_FOUND for a userId that is not a uuid', async () => {
    const { agent, team } = await setupTeam('owner');

    const res = await agent.delete(`/teams/${team.id}/members/not-a-uuid`).expect(404);

    expect(res.body.error.code).toBe('MEMBER_NOT_FOUND');
  });

  it('returns 404 TEAM_NOT_FOUND for a non-member and removes nobody', async () => {
    const { agent } = await loginAs({ email: ANNA });
    const bob = await createUser({ email: BOB });
    const team = await createTeam();
    await addMember(team.id, bob.id, 'owner');

    const res = await agent.delete(`/teams/${team.id}/members/${bob.id}`).expect(404);

    expect(res.body.error.code).toBe('TEAM_NOT_FOUND');
    expect(await getRole(team.id, bob.id)).toBe('owner');
  });

  it('returns 401 UNAUTHORIZED without a session', async () => {
    const bob = await createUser({ email: BOB });
    const team = await createTeam();
    await addMember(team.id, bob.id, 'owner');

    await request(app).delete(`/teams/${team.id}/members/${bob.id}`).expect(401);

    expect(await getRole(team.id, bob.id)).toBe('owner');
  });

  it('keeps one owner when two owners remove each other at the same time', async () => {
    for (let i = 0; i < 5; i++) {
      await pool.query('TRUNCATE users, teams, team_members, sessions, tickets, ticket_comments');

      const { agent: annaAgent, user: anna } = await loginAs({ email: ANNA });
      const { agent: bobAgent, user: bob } = await loginAs({ email: BOB });
      const team = await createTeam();
      await addMember(team.id, anna.id, 'owner');
      await addMember(team.id, bob.id, 'owner');

      const results = await Promise.all([
        annaAgent.delete(`/teams/${team.id}/members/${bob.id}`),
        bobAgent.delete(`/teams/${team.id}/members/${anna.id}`),
      ]);

      // the loser gets 409 LAST_OWNER, or 404 if it was already removed before its request started
      const statuses = results.map((res) => res.status).sort();
      expect(statuses[0]).toBe(204);
      expect([404, 409]).toContain(statuses[1]);
      expect(await countOwners(team.id)).toBe(1);
    }
  });
});
