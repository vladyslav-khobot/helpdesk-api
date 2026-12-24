import type { Response } from 'supertest';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type * as z from 'zod';
import type { ZodOpenApiResponseObject } from 'zod-openapi';

import { app } from '#app.ts';
import { openApiDocument } from '#docs/document.ts';
import { authPaths } from '#modules/auth/auth.docs.ts';
import { healthPaths } from '#modules/health/health.docs.ts';
import { membersPaths } from '#modules/teams/members/members.docs.ts';
import { teamsPaths } from '#modules/teams/teams.docs.ts';
import { commentsPaths } from '#modules/tickets/comments/comments.docs.ts';
import { ticketsPaths } from '#modules/tickets/tickets.docs.ts';
import { usersPaths } from '#modules/users/users.docs.ts';
import { loginAs } from '#tests/auth.ts';
import { createUser } from '#tests/factories.ts';

type TMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

const paths = {
  ...authPaths,
  ...usersPaths,
  ...teamsPaths,
  ...membersPaths,
  ...ticketsPaths,
  ...commentsPaths,
  ...healthPaths,
};

// the status must be documented, and the body must have exactly the documented fields
const expectDocumented = (res: Response, method: TMethod, path: string, status: number) => {
  expect(res.status).toBe(status);

  const responses = paths[path]?.[method]?.responses as Record<string, ZodOpenApiResponseObject> | undefined;
  const documented = responses?.[String(status)];
  expect(documented, `${method} ${path} ${status} is not documented`).toBeDefined();

  const schema = documented?.content?.['application/json']?.schema as z.ZodType | undefined;
  if (!schema) {
    expect(res.text).toBe('');
    return;
  }

  // parse() drops unknown fields, so an undocumented field makes the objects different
  expect(schema.parse(res.body)).toEqual(res.body);
};

describe('API docs', () => {
  it('serves the docs page', async () => {
    const res = await request(app).get('/docs/').expect(200);

    expect(res.headers['content-type']).toContain('text/html');
  });

  it('puts all module paths into the document', () => {
    expect(Object.keys(openApiDocument.paths ?? {}).sort()).toEqual(Object.keys(paths).sort());
  });

  it('describes real successful responses', async () => {
    const { agent, user } = await loginAs({ email: 'owner@example.com' });
    const memberUser = await createUser({ email: 'member@example.com' });

    expectDocumented(await agent.get('/health'), 'get', '/health', 200);
    expectDocumented(await agent.get('/health/ready'), 'get', '/health/ready', 200);
    expectDocumented(await agent.get('/auth/me'), 'get', '/auth/me', 200);
    expectDocumented(
      await agent.post('/users').send({ email: 'new@example.com', password: 'long-password-12345' }),
      'post', '/users', 201,
    );

    const teamRes = await agent.post('/teams').send({ name: 'Docs team' });
    expectDocumented(teamRes, 'post', '/teams', 201);
    const teamUrl = `/teams/${teamRes.body.data.id}`;
    expectDocumented(await agent.get('/teams'), 'get', '/teams', 200);
    expectDocumented(await agent.get(teamUrl), 'get', '/teams/{teamId}', 200);

    const membersPath = '/teams/{teamId}/members';
    const memberUrl = `${teamUrl}/members/${memberUser.id}`;
    expectDocumented(
      await agent.post(`${teamUrl}/members`).send({ email: memberUser.email }),
      'post', membersPath, 201,
    );
    expectDocumented(await agent.get(`${teamUrl}/members`), 'get', membersPath, 200);
    expectDocumented(await agent.patch(memberUrl).send({ role: 'owner' }), 'patch', `${membersPath}/{userId}`, 200);
    expectDocumented(await agent.delete(memberUrl), 'delete', `${membersPath}/{userId}`, 204);

    const ticketsPath = '/teams/{teamId}/tickets';
    const ticketBody = { title: 'Title', description: 'Description', assigneeId: user.id };
    const ticketRes = await agent.post(`${teamUrl}/tickets`).send(ticketBody);
    expectDocumented(ticketRes, 'post', ticketsPath, 201);
    const ticketUrl = `${teamUrl}/tickets/${ticketRes.body.data.id}`;
    expectDocumented(await agent.get(`${teamUrl}/tickets`), 'get', ticketsPath, 200);
    expectDocumented(await agent.get(ticketUrl), 'get', `${ticketsPath}/{ticketId}`, 200);
    expectDocumented(
      await agent.put(ticketUrl).send({ ...ticketBody, status: 'closed', priority: 'low' }),
      'put', `${ticketsPath}/{ticketId}`, 200,
    );

    const commentsPath = `${ticketsPath}/{ticketId}/comments`;
    const commentRes = await agent.post(`${ticketUrl}/comments`).send({ body: 'Comment' });
    expectDocumented(commentRes, 'post', commentsPath, 201);
    expectDocumented(await agent.get(`${ticketUrl}/comments`), 'get', commentsPath, 200);
    expectDocumented(
      await agent.delete(`${ticketUrl}/comments/${commentRes.body.data.id}`),
      'delete', `${commentsPath}/{id}`, 204,
    );

    expectDocumented(await agent.delete(ticketUrl), 'delete', `${ticketsPath}/{ticketId}`, 204);
    expectDocumented(await agent.delete(teamUrl), 'delete', '/teams/{teamId}', 204);
    expectDocumented(await agent.post('/auth/logout'), 'post', '/auth/logout', 204);
  });

  it('describes real error responses', async () => {
    const { agent } = await loginAs();

    expectDocumented(await request(app).get('/auth/me'), 'get', '/auth/me', 401);
    expectDocumented(await agent.post('/teams').send({}), 'post', '/teams', 400);
    // the whole body is invalid, so `field` is null
    expectDocumented(await agent.post('/teams').send([]), 'post', '/teams', 400);
    expectDocumented(await agent.get('/teams/unknown'), 'get', '/teams/{teamId}', 404);
  });
});
