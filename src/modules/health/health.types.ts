type TDatabaseStatus = 'ok' | 'error';

interface IReadyResponse {
  status: 'ok' | 'unavailable' | 'shutting_down';
  checks?: {
    database: TDatabaseStatus;
  };
}

export type { IReadyResponse };
