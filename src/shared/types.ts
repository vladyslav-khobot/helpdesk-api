interface IAppInfo {
  name: string;
  environment: string;
  nodeVersion: string;
  pid: number;
}

interface IErrorInstance {
  code: string;
  message: string;
}

interface IError {
  error: IErrorInstance;
}

interface IValidationErrorDetails {
  field: string | null;
  message: string;
}

interface IValidationErrorInstance extends IErrorInstance {
  details: IValidationErrorDetails[];
}

interface IValidationError extends IError {
  error: IValidationErrorInstance;
}

export type {
  IAppInfo,
  IError,
  IValidationErrorDetails,
  IValidationError,
};
