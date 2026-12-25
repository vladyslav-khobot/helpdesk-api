import { execFile } from 'node:child_process';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { app } from '#app.ts';
import { pool } from '#db/pool.ts';
import { addMember, createTeam, createTicket, createUser } from '#tests/factories.ts';

const DEMO_USER_ID = '00000000-0000-7000-8000-000000000001';
const DEMO_TEAM_ID = '00000000-0000-7000-8000-000000000002';
const DEMO_CREDENTIALS = { email: 'demo@example.com', password: 'demo-password-12345' };

const scriptPath = fileURLToPath(new URL('../reset-demo.ts', import.meta.url));

// runs the script the same way as `npm run db:reset-demo`, but with the test database from process.env
const resetDemo = () => promisify(execFile)(process.execPath, [scriptPath], { env: process.env });

const getTeamNames = async () => {
  const { rows } = await pool.query<{ name: string }>('SELECT name FROM teams ORDER BY name');
  return rows.map(({ name }) => name);
};

describe('db:reset-demo', () => {
  it('creates demo data, the demo user can log in and see it', async () => {
    await resetDemo();

    const agent = request.agent(app);
    await agent.post('/auth/login').send(DEMO_CREDENTIALS).expect(200);

    const teams = await agent.get('/teams').expect(200);
    expect(teams.body.data).toMatchObject([{ id: DEMO_TEAM_ID, name: 'Demo team', role: 'owner' }]);

    const tickets = await agent.get(`/teams/${DEMO_TEAM_ID}/tickets`).expect(200);
    expect(tickets.body.data).toHaveLength(6);
  });

  it('restores changed demo data and ends demo sessions', async () => {
    await resetDemo();

    const agent = request.agent(app);
    await agent.post('/auth/login').send(DEMO_CREDENTIALS).expect(200);
    await pool.query('UPDATE tickets SET title = $1', ['spam']);
    await createTicket(DEMO_TEAM_ID, { title: 'spam' });

    await resetDemo();

    const { rows } = await pool.query<{ title: string }>('SELECT title FROM tickets');
    expect(rows).toHaveLength(6);
    expect(rows.map(({ title }) => title)).not.toContain('spam');
    await agent.get('/auth/me').expect(401);
  });

  it('removes teams where the demo user is the only owner and keeps all others', async () => {
    await resetDemo();
    const bob = await createUser({ email: 'bob@example.com' });

    const onlyDemo = await createTeam('demo is the only owner');
    await addMember(onlyDemo.id, DEMO_USER_ID, 'owner');

    const demoWithMember = await createTeam('demo is the owner, bob is a member');
    await addMember(demoWithMember.id, DEMO_USER_ID, 'owner');
    await addMember(demoWithMember.id, bob.id, 'member');

    const bobTeam = await createTeam('bob is the owner, demo is a member');
    await addMember(bobTeam.id, bob.id, 'owner');
    await addMember(bobTeam.id, DEMO_USER_ID, 'member');

    const shared = await createTeam('both are owners');
    await addMember(shared.id, bob.id, 'owner');
    await addMember(shared.id, DEMO_USER_ID, 'owner');

    const foreign = await createTeam('without demo');
    await addMember(foreign.id, bob.id, 'owner');

    await resetDemo();

    expect((await getTeamNames()).sort()).toEqual([
      'Demo team',
      'bob is the owner, demo is a member',
      'both are owners',
      'without demo',
    ]);
  });

  it('keeps tickets of the demo user in teams of other users, without the author', async () => {
    await resetDemo();
    const bob = await createUser({ email: 'bob@example.com' });
    const team = await createTeam('bob team');
    await addMember(team.id, bob.id, 'owner');
    const ticket = await createTicket(team.id, { authorId: DEMO_USER_ID });

    await resetDemo();

    const { rows } = await pool.query('SELECT id, author_id FROM tickets WHERE team_id = $1', [team.id]);
    expect(rows).toEqual([{ id: ticket.id, author_id: null }]);
  });

  it('keeps the old demo data if the seed fails', async () => {
    await resetDemo();
    // the seed fails on the unique email, because another user has taken it
    await pool.query('UPDATE users SET email = $1 WHERE id = $2', ['old-demo@example.com', DEMO_USER_ID]);
    await createUser({ email: DEMO_CREDENTIALS.email });

    await expect(resetDemo()).rejects.toThrow();

    expect(await getTeamNames()).toEqual(['Demo team']);
    const { rows } = await pool.query('SELECT email FROM users WHERE id = $1', [DEMO_USER_ID]);
    expect(rows).toEqual([{ email: 'old-demo@example.com' }]);
  });
});
