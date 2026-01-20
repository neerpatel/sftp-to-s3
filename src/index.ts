import * as dotenv from 'dotenv';
import { configLoader } from './config/ConfigLoader';
import { initializeLogger } from './logging/Logger';
import { UserConfigManager } from './auth/UserConfig';
import { AuthenticationManager } from './auth/AuthenticationManager';
import { SFTPServer } from './server/SFTPServer';
import { ConfigWatcher } from './config/ConfigWatcher';

// Load environment variables
dotenv.config();

let sftpServer: SFTPServer | null = null;
let configWatcher: ConfigWatcher | null = null;
let userConfigManager: UserConfigManager | null = null;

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
  let usersConfig;
  try {
    usersConfig = configLoader.loadUsersConfig();
    logger.info('User configuration loaded and validated', {
      userCount: usersConfig.users.length,
    });
  } catch (error) {
    logger.fatal('Failed to load user configuration', error as Error);
    process.exit(1);
  }

  // Initialize authentication system
  userConfigManager = new UserConfigManager(usersConfig);
  const authManager = new AuthenticationManager(userConfigManager);

  logger.info('Authentication system initialized', {
    userCount: userConfigManager.getUserCount(),
  });

  // Initialize and start SFTP server
  try {
    sftpServer = new SFTPServer(authManager, appConfig.server);
    await sftpServer.start();

    logger.info('SFTP server started successfully', {
      port: appConfig.server.port,
    });
  } catch (error) {
    logger.fatal('Failed to start SFTP server', error as Error);
    process.exit(1);
  }

  // Enable configuration hot reload if ENABLE_CONFIG_RELOAD is set
  if (process.env.ENABLE_CONFIG_RELOAD === 'true') {
    logger.info('Enabling configuration hot reload');

    configWatcher = new ConfigWatcher(appConfig.userConfigPath, configLoader);

    configWatcher.on('reload', (newConfig) => {
      logger.info('Reloading user configuration', {
        userCount: newConfig.users.length,
      });

      try {
        userConfigManager!.reload(newConfig);
        logger.info('User configuration reloaded successfully', {
          userCount: newConfig.users.length,
        });
      } catch (error) {
        logger.error('Failed to apply reloaded configuration', error as Error);
      }
    });

    configWatcher.on('reload-error', (error) => {
      logger.error('Configuration reload error', error);
    });

    configWatcher.start();
  }
}

// Handle graceful shutdown
async function handleShutdown(signal: string): Promise<void> {
  const logger = initializeLogger();
  logger.info('Received shutdown signal', { signal });

  // Stop config watcher
  if (configWatcher) {
    configWatcher.stop();
  }

  // Stop SFTP server
  if (sftpServer) {
    try {
      await sftpServer.stop();
      logger.info('SFTP server stopped gracefully');
    } catch (error) {
      logger.error('Error stopping SFTP server', error as Error);
    }
  }

  process.exit(0);
}

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  const logger = initializeLogger();
  logger.fatal('Uncaught exception', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  const logger = initializeLogger();
  logger.fatal('Unhandled rejection', reason as Error, {
    promise: promise.toString(),
  });
  process.exit(1);
});

// Start the application
main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
