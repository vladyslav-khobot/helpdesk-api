import type { TCreateCommentData } from './comments.validation.ts';

interface ICommentRow {
  id: string;
  ticket_id: string;
  body: string;
  created_at: Date;
}

interface IComment {
  id: string;
  ticketId: string;
  body: string;
  createdAt: Date;
}

interface ICommentRequestParams {
  ticketID: string;
}

interface ICommentDeleteRequestParams extends ICommentRequestParams {
  id: string;
}

export type {
  ICommentRow,
  IComment,
  TCreateCommentData,
  ICommentRequestParams,
  ICommentDeleteRequestParams,
}
