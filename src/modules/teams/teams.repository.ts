import { pool } from '#db/pool.ts';

import {
  adaptTeamWithUserRoleFromRows,
  adaptTeamFromRow,
  adaptTeamWithUserRoleFromRow,
} from './teams.adapters.ts';
import type {
  ITeamWithUserRoleRow,
  ITeamWithUserRole,
  ITeam,
  ITeamRow,
} from './teams.types.ts';

export const getUserTeams = async (userId: string): Promise<ITeamWithUserRole[]> => {
  const { rows } = await pool.query<ITeamWithUserRoleRow>(
    `
      SELECT t.id, t.name, t.created_at, t.updated_at, m.role FROM teams t
      JOIN team_members m ON m.team_id = t.id
      WHERE m.user_id = $1
      ORDER BY t.created_at DESC, t.id DESC
    `,
    [userId],
  );

  return adaptTeamWithUserRoleFromRows(rows);
};

export const getUserTeam = async (teamId: string, userId: string): Promise<ITeamWithUserRole | null> => {
  const { rows } = await pool.query<ITeamWithUserRoleRow>(
    `
      SELECT t.id, t.name, t.created_at, t.updated_at, m.role FROM team_members m
      JOIN teams t ON t.id = m.team_id
      WHERE m.team_id = $1 AND m.user_id = $2
    `,
    [teamId, userId],
  );

  return rows.length ? adaptTeamWithUserRoleFromRow(rows[0]) : null;
};

export const createTeam = async (userId: string, name: string): Promise<ITeam> => {
  const { rows } = await pool.query<ITeamRow>(
    `
      WITH team AS (
        INSERT INTO teams (name)
        VALUES ($1)
        RETURNING id, name, created_at, updated_at
      ),
      members AS (
        INSERT INTO team_members (team_id, user_id, role)
        SELECT id, $2, 'owner' FROM team
      )
      SELECT id, name, created_at, updated_at FROM team
    `,
    [name, userId],
  );

  return adaptTeamFromRow(rows[0]);
};

export const removeTeam = async (teamId: string): Promise<void> => {
  await pool.query(
    `
      DELETE FROM teams
      WHERE id = $1
    `,
    [teamId],
  );
};
