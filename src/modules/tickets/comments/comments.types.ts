import type { TCreateCommentData } from './comments.validation.ts';

interface ICommentRow {
  id: string;
  ticket_id: string;
  body: string;
  author_id: string | null;
  author_email: string | null;
  created_at: Date;
}

interface IAuthor {
  id: string;
  email: string;
}

interface IComment {
  id: string;
  ticketId: string;
  body: string;
  author: IAuthor | null;
  createdAt: Date;
}

interface ICommentRequestParams {
  ticketId: string;
}

interface ICommentRequestWithIDParams extends ICommentRequestParams {
  id: string;
}

export type {
  ICommentRow,
  IComment,
  TCreateCommentData,
  ICommentRequestParams,
  ICommentRequestWithIDParams,
}
