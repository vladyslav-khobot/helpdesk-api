import { pool } from '#db/pool.ts';
import type { ITicket, ITicketRow } from '#modules/tickets/tickets.types.ts';
import { adaptTicketFromRow } from '#modules/tickets/tickets.adapters.ts';
import type { ICommentRow } from '#modules/tickets/comments/comments.types.ts';
import { adaptCommentFromRow } from '#modules/tickets/comments/comments.adapters.ts';
import type { IUser } from '#modules/users/users.types.ts';
import { adaptUserFromRow } from '#modules/users/users.adapters.ts';
import { hashPassword } from '#modules/users/users.password.ts';

type TTicketOverrides = Partial<Omit<ITicket, 'createdAt' | 'teamId'>> & {
  createdAt?: Date | string;
};

type TUserOverrides = Partial<Omit<IUser, 'createdAt'>> & {
  password?: string;
  createdAt?: Date | string;
};

export const DEFAULT_USER_PASSWORD = 'Rehy23_u&85757567458479!' as const;

// a ticket always belongs to a team, so teamId is required
export const createTicket = async (teamId: string, overrides: TTicketOverrides = {}) => {
  const { rows } = await pool.query<ITicketRow>(
    `
      INSERT INTO tickets (id, title, description, status, priority, created_at, updated_at, team_id, author_id, assignee_id)
      VALUES (coalesce($1, uuidv7()), $2, $3, $4, $5, coalesce($6, now()), coalesce($7, now()), $8, $9, $10)
      RETURNING id, team_id, title, description, status, priority, author_id, assignee_id, created_at, updated_at
    `,
    [
      overrides.id ?? null,
      overrides.title ?? 'New ticket',
      overrides.description ?? 'Test new ticket',
      overrides.status ?? 'open',
      overrides.priority ?? 'medium',
      overrides.createdAt ?? null,
      overrides.updatedAt ?? null,
      teamId,
      overrides.authorId ?? null,
      overrides.assigneeId ?? null,
    ]
  );

  return adaptTicketFromRow(rows[0]);
};

// authorId is optional: a comment without an author is the same as a comment of a deleted user
export const createComment = async (ticketID: string, body: string, authorId: string | null = null) => {
  const { rows } = await pool.query<ICommentRow>(
    `
      INSERT INTO ticket_comments (ticket_id, body, author_id)
      VALUES ($1, $2, $3)
      RETURNING id, ticket_id, body, author_id, NULL::text AS author_email, created_at
    `,
    [ticketID, body, authorId]
  );

  return adaptCommentFromRow(rows[0]);
};

export const createUser = async (overrides: TUserOverrides = {}) => {
  const passwordHash = await hashPassword(overrides.password ?? DEFAULT_USER_PASSWORD);

  const { rows } = await pool.query(
    `
      INSERT INTO users(id, email, password_hash, created_at, updated_at)
      VALUES (coalesce($1, uuidv7()), $2, $3, coalesce($4, now()), coalesce($5, now()))
      RETURNING id, email, created_at, updated_at
    `,
    [
      overrides.id ?? null,
      overrides.email ?? 'test@gmail.com',
      passwordHash,
      overrides.createdAt ?? null,
      overrides.updatedAt ?? null,
    ],
  );

  return adaptUserFromRow(rows[0]);
};

type TTeamRoleOverride = 'owner' | 'member';

// creates a team straight in the database. Members are added separately with addMember.
export const createTeam = async (name = 'Test team') => {
  const { rows } = await pool.query<{ id: string; name: string }>(
    'INSERT INTO teams (name) VALUES ($1) RETURNING id, name',
    [name],
  );

  return rows[0];
};

export const addMember = async (teamId: string, userId: string, role: TTeamRoleOverride = 'member') => {
  await pool.query(
    'INSERT INTO team_members (team_id, user_id, role) VALUES ($1, $2, $3)',
    [teamId, userId, role],
  );
};
