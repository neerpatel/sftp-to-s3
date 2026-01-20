export type AuthMethod = 'password' | 'publickey' | 'both';

export interface UserPermissions {
  allowRead: boolean;
  allowWrite: boolean;
  allowDelete: boolean;
}

export interface S3Config {
  bucket: string;
  prefix: string;
  region: string;
}

export interface UserConfig {
  username: string;
  authMethod: AuthMethod;
  password?: string;
  publicKeys?: string[];
  s3: S3Config;
  permissions: UserPermissions;
}

export interface UsersConfig {
  users: UserConfig[];
}

export interface ServerConfig {
  port: number;
  hostKeyPath: string;
  maxConnections: number;
  connectionTimeout: number;
}

export interface LogConfig {
  level: string;
  format: 'json' | 'pretty';
}

export interface S3ClientConfig {
  streamChunkSize: number;
  multipartThreshold: number;
  maxRetries: number;
}

export interface AppConfig {
  server: ServerConfig;
  log: LogConfig;
  s3Client: S3ClientConfig;
  userConfigPath: string;
}
