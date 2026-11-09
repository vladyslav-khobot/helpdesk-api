interface IAppInfo {
  name: string;
  environment: string;
  nodeVersion: string;
  pid: number;
}

interface IError {
  error: {
    code: string;
    message: string;
  };
}

export type {
  IAppInfo,
  IError,
};
