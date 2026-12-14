import type { TTeamRole } from '../teams.types.ts';

interface ITeamMemberRow {
  user_id: string;
  email: string;
  role: TTeamRole;
  joined_at: Date;
}

interface ITeamMember {
  userId: string;
  email: string;
  role: TTeamRole;
  joinedAt: Date;
}

type TTeamMemberUpdateStatus = 'not_found' | 'last_owner' | 'success';

interface IChangeMemberParams {
  userId: string;
}

interface IChangeMemberResult {
  status: TTeamMemberUpdateStatus;
  member?: ITeamMember;
}

export type {
  ITeamMemberRow,
  ITeamMember,
  TTeamMemberUpdateStatus,
  IChangeMemberParams,
  IChangeMemberResult,
};
