export class SFTPError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'SFTPError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export class AuthenticationError extends Error {
  constructor(
    message: string,
    public username?: string,
    public method?: string
  ) {
    super(message);
    this.name = 'AuthenticationError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export class S3Error extends Error {
  constructor(
    message: string,
    public code: string,
    public bucket?: string,
    public key?: string
  ) {
    super(message);
    this.name = 'S3Error';
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export class FileSystemError extends Error {
  constructor(
    message: string,
    public path: string,
    public operation?: string
  ) {
    super(message);
    this.name = 'FileSystemError';
    Error.captureStackTrace(this, this.constructor);
  }
}
