import crypto from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '#app.ts';
import { pool } from '#db/pool.ts';
import { loginAs } from '#tests/auth.ts';
import { addMember, createTeam, createUser } from '#tests/factories.ts';

const ANNA = 'anna@example.com';
const BOB = 'bob@example.com';

const getRole = async (teamId: string, userId: string) => {
  const { rows } = await pool.query<{ role: string }>(
    'SELECT role FROM team_members WHERE team_id = $1 AND user_id = $2',
    [teamId, userId],
  );
  return rows[0]?.role ?? null;
};

const countRows = async (table: 'teams' | 'team_members') => {
  const { rows } = await pool.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${table}`);
  return rows[0].count;
};

describe('POST /teams', () => {
  it('returns 201 with the team and Location header', async () => {
    const { agent } = await loginAs({ email: ANNA });

    const res = await agent
      .post('/teams')
      .send({ name: 'Support' })
      .expect(201);

    expect(Object.keys(res.body.data).sort()).toEqual(['createdAt', 'id', 'name', 'updatedAt']);
    expect(res.body.data.name).toBe('Support');
    expect(res.headers.location).toBe(`/teams/${res.body.data.id}`);
  });

  it('makes the creator the owner of the new team', async () => {
    const { agent, user } = await loginAs({ email: ANNA });

    const res = await agent.post('/teams').send({ name: 'Support' }).expect(201);

    expect(await getRole(res.body.data.id, user.id)).toBe('owner');
    expect(await countRows('team_members')).toBe(1);
  });

  it('trims the team name', async () => {
    const { agent } = await loginAs({ email: ANNA });

    const res = await agent.post('/teams').send({ name: '  Support  ' }).expect(201);

    expect(res.body.data.name).toBe('Support');
  });

  it.each([
    ['missing name', {}],
    ['empty name', { name: '' }],
    ['whitespace-only name', { name: '   ' }],
    ['name longer than 100 characters', { name: 'a'.repeat(101) }],
    ['non-string name', { name: 42 }],
  ])('returns 400 VALIDATION_ERROR for %s', async (_title, body) => {
    const { agent } = await loginAs({ email: ANNA });

    const res = await agent.post('/teams').send(body).expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await countRows('teams')).toBe(0);
  });

  it('accepts a name of exactly 100 characters', async () => {
    const { agent } = await loginAs({ email: ANNA });

    await agent.post('/teams').send({ name: 'a'.repeat(100) }).expect(201);
  });

  it('returns 401 UNAUTHORIZED without a session and creates nothing', async () => {
    const res = await request(app).post('/teams').send({ name: 'Support' }).expect(401);

    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(await countRows('teams')).toBe(0);
  });
});

describe('GET /teams', () => {
  it('returns only the teams of the current user, with the user role in each', async () => {
    const { agent, user } = await loginAs({ email: ANNA });
    const bob = await createUser({ email: BOB });

    const owned = await createTeam('Owned');
    await addMember(owned.id, user.id, 'owner');
    const joined = await createTeam('Joined');
    await addMember(joined.id, user.id, 'member');
    const foreign = await createTeam('Foreign');
    await addMember(foreign.id, bob.id, 'owner');

    const res = await agent.get('/teams').expect(200);

    const byId = Object.fromEntries(res.body.data.map((team: { id: string; role: string }) => [team.id, team.role]));
    expect(byId).toEqual({ [owned.id]: 'owner', [joined.id]: 'member' });
  });

  it('returns an empty list when the user has no teams', async () => {
    const { agent } = await loginAs({ email: ANNA });

    const res = await agent.get('/teams').expect(200);

    expect(res.body.data).toEqual([]);
  });

  it('returns 401 UNAUTHORIZED without a session', async () => {
    const res = await request(app).get('/teams').expect(401);

    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('GET /teams/:teamId', () => {
  it('returns 200 with the team and the current user role', async () => {
    const { agent, user } = await loginAs({ email: ANNA });
    const team = await createTeam('Support');
    await addMember(team.id, user.id, 'member');

    const res = await agent.get(`/teams/${team.id}`).expect(200);

    expect(res.body.data.id).toBe(team.id);
    expect(res.body.data.name).toBe('Support');
    expect(res.body.data.role).toBe('member');
  });

  it('returns 404 TEAM_NOT_FOUND for a team the user is not a member of', async () => {
    const { agent } = await loginAs({ email: ANNA });
    const bob = await createUser({ email: BOB });
    const team = await createTeam();
    await addMember(team.id, bob.id, 'owner');

    const res = await agent.get(`/teams/${team.id}`).expect(404);

    expect(res.body.error.code).toBe('TEAM_NOT_FOUND');
  });

  it('returns the same 404 for a team that does not exist', async () => {
    const { agent } = await loginAs({ email: ANNA });

    const res = await agent.get(`/teams/${crypto.randomUUID()}`).expect(404);

    expect(res.body.error.code).toBe('TEAM_NOT_FOUND');
  });

  it('returns 404 TEAM_NOT_FOUND for a teamId that is not a uuid', async () => {
    const { agent } = await loginAs({ email: ANNA });

    const res = await agent.get('/teams/not-a-uuid').expect(404);

    expect(res.body.error.code).toBe('TEAM_NOT_FOUND');
  });

  it('returns 401 UNAUTHORIZED without a session', async () => {
    const team = await createTeam();

    const res = await request(app).get(`/teams/${team.id}`).expect(401);

    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('DELETE /teams/:teamId', () => {
  it('lets the owner delete the team, memberships are removed by cascade', async () => {
    const { agent, user } = await loginAs({ email: ANNA });
    const bob = await createUser({ email: BOB });
    const team = await createTeam();
    await addMember(team.id, user.id, 'owner');
    await addMember(team.id, bob.id, 'member');

    await agent.delete(`/teams/${team.id}`).expect(204);

    expect(await countRows('teams')).toBe(0);
    expect(await countRows('team_members')).toBe(0);
  });

  it('returns 403 FORBIDDEN for a member and keeps the team', async () => {
    const { agent, user } = await loginAs({ email: ANNA });
    const bob = await createUser({ email: BOB });
    const team = await createTeam();
    await addMember(team.id, bob.id, 'owner');
    await addMember(team.id, user.id, 'member');

    const res = await agent.delete(`/teams/${team.id}`).expect(403);

    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(await countRows('teams')).toBe(1);
  });

  it('returns 404 TEAM_NOT_FOUND for a non-member and keeps the team', async () => {
    const { agent } = await loginAs({ email: ANNA });
    const bob = await createUser({ email: BOB });
    const team = await createTeam();
    await addMember(team.id, bob.id, 'owner');

    const res = await agent.delete(`/teams/${team.id}`).expect(404);

    expect(res.body.error.code).toBe('TEAM_NOT_FOUND');
    expect(await countRows('teams')).toBe(1);
  });

  it('returns 401 UNAUTHORIZED without a session', async () => {
    const team = await createTeam();

    await request(app).delete(`/teams/${team.id}`).expect(401);

    expect(await countRows('teams')).toBe(1);
  });
});

describe('cascades from users', () => {
  it('removes memberships of a deleted user', async () => {
    const anna = await createUser({ email: ANNA });
    const team = await createTeam();
    await addMember(team.id, anna.id, 'owner');

    await pool.query('DELETE FROM users WHERE id = $1', [anna.id]);

    expect(await countRows('team_members')).toBe(0);
  });
});
