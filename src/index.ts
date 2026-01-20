import * as dotenv from 'dotenv';
import { configLoader } from './config/ConfigLoader';
import { initializeLogger } from './logging/Logger';

// Load environment variables
dotenv.config();

async function main(): Promise<void> {
  // Initialize configuration
  const appConfig = configLoader.getAppConfig();

  // Initialize logger
  const logger = initializeLogger(appConfig.log.level, appConfig.log.format);

  logger.info('SFTP-to-S3 Proxy Server starting...', {
    version: '1.0.0',
    nodeVersion: process.version,
  });

  logger.info('Configuration loaded', {
    port: appConfig.server.port,
    logLevel: appConfig.log.level,
    userConfigPath: appConfig.userConfigPath,
  });

  // Load and validate user configuration
  try {
    const usersConfig = configLoader.loadUsersConfig();
    logger.info('User configuration loaded and validated', {
      userCount: usersConfig.users.length,
    });
  } catch (error) {
    logger.fatal('Failed to load user configuration', error as Error);
    process.exit(1);
  }

  // TODO: Initialize and start SFTP server
  logger.warn('SFTP server implementation not yet complete');
  logger.info('Server initialization complete (stub mode)');
}

// Handle graceful shutdown
function handleShutdown(signal: string): void {
  const logger = initializeLogger();
  logger.info('Received shutdown signal', { signal });
  // TODO: Graceful shutdown of SFTP server
  process.exit(0);
}

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

// Start the application
main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
