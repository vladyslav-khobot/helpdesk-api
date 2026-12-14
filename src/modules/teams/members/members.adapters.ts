import type { ITeamMember, ITeamMemberRow } from './members.types.ts';

export const adaptTeamMemberFromRow = (row: ITeamMemberRow): ITeamMember => {
  return {
    userId: row.user_id,
    email: row.email,
    role: row.role,
    joinedAt: row.joined_at,
  };
};

export const adaptTeamMembersFromRows = (rows: ITeamMemberRow[]): ITeamMember[] => {
  return rows.map(adaptTeamMemberFromRow);
}
