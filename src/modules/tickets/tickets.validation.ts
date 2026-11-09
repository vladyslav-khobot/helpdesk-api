import type { ICreateTicketData } from './tickets.types.ts';

export const validateTicketData = (data: unknown): ICreateTicketData | null => {
  if (!data
    || typeof data !== 'object'
    || !('title' in data)
    || typeof data.title !== 'string'
    || !('description' in data)
    || typeof data.description !== 'string'
  ) {
    return null;
  }

  const trimmedTitle = data.title.trim();
  const trimmedDescription = data.description.trim();

  if (!trimmedTitle || !trimmedDescription) {
    return null;
  }

  return {
    title: trimmedTitle,
    description: trimmedDescription,
  };
};
