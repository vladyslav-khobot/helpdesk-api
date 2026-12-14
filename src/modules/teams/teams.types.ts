type TTeamRole = 'owner' | 'member';

interface ITeamRow {
  id: string;
  name: string;
  created_at: Date;
  updated_at: Date;
}

interface ITeam {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

interface ITeamWithUserRoleRow extends ITeamRow {
  role: TTeamRole;
}

interface ITeamWithUserRole extends ITeam {
  role: TTeamRole;
}

export type {
  TTeamRole,
  ITeamRow,
  ITeam,
  ITeamWithUserRoleRow,
  ITeamWithUserRole,
};
