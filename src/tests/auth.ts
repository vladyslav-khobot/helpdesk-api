import request from 'supertest';

import { app } from '#app.ts';
import { createUser, DEFAULT_USER_PASSWORD } from '#tests/factories.ts';

type TAgent = ReturnType<typeof request.agent>;

// creates a user and logs in. The agent keeps the `sid` cookie and sends it with every next request.
const loginAs = async (overrides: Parameters<typeof createUser>[0] = {}) => {
  const user = await createUser(overrides);

  const agent = request.agent(app);
  await agent
    .post('/auth/login')
    .send({ email: user.email, password: overrides.password ?? DEFAULT_USER_PASSWORD })
    .expect(200);

  return { agent, user };
};

export type { TAgent };
export { loginAs };
