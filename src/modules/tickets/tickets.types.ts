import type { ICursor } from '#shared/types.ts';

import type {
  TTicketStatus,
  TTicketPriority,
  TCreateTicketData,
  TUpdateTicketData,
} from './tickets.validation.ts';

interface ITicketRow {
  id: string;
  team_id: string;
  title: string;
  description: string;
  status: TTicketStatus;
  priority: TTicketPriority;
  author_id: string | null;
  assignee_id: string | null;
  created_at: Date;
  updated_at: Date;
}

interface ITicketListItemRow extends ITicketRow {
  comments_count: string;
}

interface ITicket {
  id: string;
  teamId: string;
  title: string;
  description: string;
  status: TTicketStatus;
  priority: TTicketPriority;
  authorId: string | null;
  assigneeId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface ITicketListItem extends ITicket {
  commentsCount: number;
}

interface ITicketListResponse {
  items: ITicketListItem[];
  hasMore: boolean;
}

interface ITicketsListFilter {
  teamId: string;
  limit: number;
  cursor?: ICursor;
  status?: TTicketStatus;
  priority?: TTicketPriority;
  assigneeId?: string | null;
}

type TTicketUpdateStatus = 'empty' | 'not_a_member' | 'success';

interface ITicketUpdateResult {
  status: TTicketUpdateStatus;
  ticket?: ITicket;
}

export type {
  ITicketRow,
  ITicketListItemRow,
  ITicket,
  ITicketListItem,
  TCreateTicketData,
  TUpdateTicketData,
  ITicketListResponse,
  ITicketsListFilter,
  ITicketUpdateResult,
};
