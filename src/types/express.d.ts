import type { ITeamWithUserRole } from '#modules/teams/teams.types.ts';
import type { IUser } from '#modules/users/users.types.ts';

declare global {
  namespace Express {
    interface Request {
      currentUser?: IUser;
      membershipTeam?: ITeamWithUserRole;
    }
  }
}
