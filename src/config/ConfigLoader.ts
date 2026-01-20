import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_CONFIG } from './defaults';
import { AppConfig, UsersConfig } from './types';
import { validateUsersConfig } from './ConfigValidator';

export class ConfigLoader {
  private appConfig: AppConfig;

  constructor() {
    this.appConfig = this.loadAppConfig();
  }

  private loadAppConfig(): AppConfig {
    const config: AppConfig = { ...DEFAULT_CONFIG };

    // Override with environment variables
    if (process.env.SFTP_PORT) {
      config.server.port = parseInt(process.env.SFTP_PORT, 10);
    }

    if (process.env.SFTP_HOST_KEY_PATH) {
      config.server.hostKeyPath = process.env.SFTP_HOST_KEY_PATH;
    }

    if (process.env.SFTP_MAX_CONNECTIONS) {
      config.server.maxConnections = parseInt(process.env.SFTP_MAX_CONNECTIONS, 10);
    }

    if (process.env.CONNECTION_TIMEOUT) {
      config.server.connectionTimeout = parseInt(process.env.CONNECTION_TIMEOUT, 10);
    }

    if (process.env.LOG_LEVEL) {
      config.log.level = process.env.LOG_LEVEL;
    }

    if (process.env.LOG_FORMAT && (process.env.LOG_FORMAT === 'json' || process.env.LOG_FORMAT === 'pretty')) {
      config.log.format = process.env.LOG_FORMAT;
    }

    if (process.env.STREAM_CHUNK_SIZE) {
      config.s3Client.streamChunkSize = parseInt(process.env.STREAM_CHUNK_SIZE, 10);
    }

    if (process.env.S3_MULTIPART_THRESHOLD) {
      config.s3Client.multipartThreshold = parseInt(process.env.S3_MULTIPART_THRESHOLD, 10);
    }

    if (process.env.USER_CONFIG_PATH) {
      config.userConfigPath = process.env.USER_CONFIG_PATH;
    }

    return config;
  }

  public getAppConfig(): AppConfig {
    return this.appConfig;
  }

  public loadUsersConfig(configPath?: string): UsersConfig {
    const userConfigPath = configPath || this.appConfig.userConfigPath;

    if (!fs.existsSync(userConfigPath)) {
      throw new Error(`User configuration file not found: ${userConfigPath}`);
    }

    let rawData: string;
    try {
      rawData = fs.readFileSync(userConfigPath, 'utf-8');
    } catch (error) {
      throw new Error(`Failed to read user configuration file: ${(error as Error).message}`);
    }

    let parsedConfig: unknown;
    try {
      parsedConfig = JSON.parse(rawData);
    } catch (error) {
      throw new Error(`Invalid JSON in user configuration file: ${(error as Error).message}`);
    }

    const validation = validateUsersConfig(parsedConfig);
    if (!validation.valid) {
      const errorMessages = validation.errors?.join('\n  - ') || 'Unknown validation error';
      throw new Error(`User configuration validation failed:\n  - ${errorMessages}`);
    }

    return validation.value as UsersConfig;
  }

  public validateUsersConfigFile(configPath: string): {
    valid: boolean;
    errors?: string[];
    config?: UsersConfig;
  } {
    try {
      const config = this.loadUsersConfig(configPath);
      return {
        valid: true,
        config,
      };
    } catch (error) {
      return {
        valid: false,
        errors: [(error as Error).message],
      };
    }
  }
}

export const configLoader = new ConfigLoader();
