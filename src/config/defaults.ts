import { AppConfig } from './types';
import * as path from 'path';

export const DEFAULT_CONFIG: AppConfig = {
  server: {
    port: 2222,
    hostKeyPath: path.join(process.cwd(), 'keys', 'ssh_host_rsa_key'),
    maxConnections: 100,
    connectionTimeout: 30000, // 30 seconds
  },
  log: {
    level: 'info',
    format: 'json',
  },
  s3Client: {
    streamChunkSize: 65536, // 64KB
    multipartThreshold: 5242880, // 5MB
    maxRetries: 3,
  },
  userConfigPath: path.join(process.cwd(), 'config', 'users.json'),
};

export const AWS_REGIONS = [
  'us-east-1',
  'us-east-2',
  'us-west-1',
  'us-west-2',
  'af-south-1',
  'ap-east-1',
  'ap-south-1',
  'ap-northeast-1',
  'ap-northeast-2',
  'ap-northeast-3',
  'ap-southeast-1',
  'ap-southeast-2',
  'ca-central-1',
  'eu-central-1',
  'eu-west-1',
  'eu-west-2',
  'eu-west-3',
  'eu-south-1',
  'eu-north-1',
  'me-south-1',
  'sa-east-1',
];

export const LOG_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'];
