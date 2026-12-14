import { DatabaseError } from 'pg';

import { pool } from '#db/pool.ts';
import { withTransaction } from '#db/transaction.ts';

import type { TTeamRole } from '../teams.types.ts';
import { adaptTeamMemberFromRow, adaptTeamMembersFromRows } from './members.adapters.ts';
import type { IChangeMemberResult, ITeamMember, ITeamMemberRow, TTeamMemberUpdateStatus } from './members.types.ts';

export const getTeamMembers = async (teamId: string): Promise<ITeamMember[]> => {
  const { rows } = await pool.query<ITeamMemberRow>(
    `
      SELECT m.user_id, u.email, m.role, m.joined_at FROM team_members m
      JOIN users u ON u.id = m.user_id
      WHERE m.team_id = $1
      ORDER BY m.joined_at DESC, m.user_id DESC
    `,
    [teamId],
  );

  return adaptTeamMembersFromRows(rows);
};

export const addTeamMember = async (teamId: string, userId: string, role: TTeamRole = 'member'): Promise<ITeamMember | null> => {
  try {
    const { rows } = await pool.query<ITeamMemberRow>(
      `
      WITH members AS (
        INSERT INTO team_members (team_id, user_id, role)
        VALUES ($1, $2, $3)
        RETURNING user_id, role, joined_at
      )
      SELECT m.user_id, u.email, m.role, m.joined_at FROM members m
      JOIN users u ON u.id = m.user_id
    `,
      [teamId, userId, role],
    );

    return adaptTeamMemberFromRow(rows[0]);
  } catch (e) {
    if (e instanceof DatabaseError && e.code === '23505' && e.constraint === 'team_members_pkey') {
      return null;
    }

    throw e;
  }
};

export const changeTeamMemberRole = async (teamId: string, userId: string, newRole: TTeamRole): Promise<IChangeMemberResult> => {
  return withTransaction(async (client): Promise<IChangeMemberResult> => {
    // 1. lock for other role changes until the current is in progress
    await client.query('SELECT id FROM teams WHERE id = $1 FOR UPDATE', [teamId]);

    // 2. check the member current role
    const { rows: roleRows } = await client.query<{ role: TTeamRole }>(
      `
        SELECT role FROM team_members
        WHERE team_id = $1 AND user_id = $2
      `,
      [teamId, userId],
    );

    const currentRole = roleRows.length ? roleRows[0].role : null;
    if (!currentRole) {
      return { status: 'not_found' };
    }

    // 3. check owners for the current role downgrade
    const isDemotion = currentRole === 'owner' && newRole !== 'owner';
    if (isDemotion) {
      const { rows } = await client.query(
        `
          SELECT count(*) FROM team_members
          WHERE team_id = $1 AND role = 'owner'
        `,
        [teamId],
      );

      if (Number(rows[0].count) === 1) {
        return { status: 'last_owner' };
      }
    }

    // 4. role update
    const { rows } = await client.query<ITeamMemberRow>(
      `
        WITH members AS (
          UPDATE team_members
            SET role = $1
            WHERE team_id = $2 AND user_id = $3
            RETURNING user_id, role, joined_at
        )
        SELECT m.user_id, u.email, m.role, m.joined_at FROM members m
        JOIN users u ON u.id = m.user_id
      `,
      [newRole, teamId, userId],
    );

    return { status: 'success', member: adaptTeamMemberFromRow(rows[0]) };
  });
};

export const deleteTeamMember = async (teamId: string, userId: string): Promise<TTeamMemberUpdateStatus> => {
  return withTransaction(async (client): Promise<TTeamMemberUpdateStatus> => {
    // 1. lock for other role changes until the current is in progress
    await client.query('SELECT id FROM teams WHERE id = $1 FOR UPDATE', [teamId]);

    // 2. check the member current role
    const { rows: roleRows } = await client.query<{ role: TTeamRole }>(
      `
        SELECT role FROM team_members
        WHERE team_id = $1 AND user_id = $2
      `,
      [teamId, userId],
    );

    const currentRole = roleRows.length ? roleRows[0].role : null;
    if (!currentRole) {
      return 'not_found';
    }

    // 3. if current role is "owner" we have to check if there's someone else before deletion
    if (currentRole === 'owner') {
      const { rows } = await client.query(
        `
          SELECT count(*) FROM team_members
          WHERE team_id = $1 AND role = 'owner'
        `,
        [teamId],
      );

      if (Number(rows[0].count) === 1) {
        return 'last_owner';
      }
    }

    // 4. delete member
    await client.query(
      `
        DELETE from team_members
        WHERE team_id = $1 AND user_id = $2
      `,
      [teamId, userId],
    );

    return 'success';
  });
};
