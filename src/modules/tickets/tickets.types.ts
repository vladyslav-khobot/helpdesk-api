interface ITicket {
  id: string;
  title: string;
  description: string;
  status: 'open' | 'in_progress' | 'closed';
}

interface ICreateTicketData {
  title: string;
  description: string;
}

export type {
  ITicket,
  ICreateTicketData,
};
