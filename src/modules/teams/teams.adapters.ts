import type {
  ITeam,
  ITeamRow,
  ITeamWithUserRole,
  ITeamWithUserRoleRow
} from '#modules/teams/teams.types.ts';

export const adaptTeamFromRow = (row: ITeamRow): ITeam => {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const adaptTeamWithUserRoleFromRow = (row: ITeamWithUserRoleRow): ITeamWithUserRole => {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    role: row.role,
  };
};

export const adaptTeamWithUserRoleFromRows = (rows: ITeamWithUserRoleRow[]): ITeamWithUserRole[] => {
  return rows.map(adaptTeamWithUserRoleFromRow);
};
