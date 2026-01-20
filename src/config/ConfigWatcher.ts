import * as fs from 'fs';
import { EventEmitter } from 'events';
import { ConfigLoader } from './ConfigLoader';
import { getLogger } from '../logging/Logger';

export class ConfigWatcher extends EventEmitter {
  private readonly logger = getLogger();
  private watcher: fs.FSWatcher | null = null;
  private readonly configPath: string;
  private readonly configLoader: ConfigLoader;
  private reloadTimeout: NodeJS.Timeout | null = null;
  private readonly debounceMs: number = 1000; // Debounce file changes

  constructor(configPath: string, configLoader: ConfigLoader) {
    super();
    this.configPath = configPath;
    this.configLoader = configLoader;
  }

  public start(): void {
    if (this.watcher) {
      this.logger.warn('Config watcher already started');
      return;
    }

    this.logger.info('Starting configuration file watcher', {
      configPath: this.configPath,
    });

    try {
      this.watcher = fs.watch(this.configPath, (eventType, filename) => {
        if (eventType === 'change') {
          this.logger.info('Configuration file changed', {
            filename,
            eventType,
          });

          // Debounce multiple rapid changes
          if (this.reloadTimeout) {
            clearTimeout(this.reloadTimeout);
          }

          this.reloadTimeout = setTimeout(() => {
            this.reloadConfig();
          }, this.debounceMs);
        }
      });

      this.watcher.on('error', (error) => {
        this.logger.error('Config watcher error', error);
        this.emit('error', error);
      });

      this.logger.info('Configuration file watcher started');
    } catch (error) {
      this.logger.error('Failed to start config watcher', error as Error);
      throw error;
    }
  }

  public stop(): void {
    if (this.reloadTimeout) {
      clearTimeout(this.reloadTimeout);
      this.reloadTimeout = null;
    }

    if (this.watcher) {
      this.logger.info('Stopping configuration file watcher');
      this.watcher.close();
      this.watcher = null;
    }
  }

  private async reloadConfig(): Promise<void> {
    this.logger.info('Reloading configuration', {
      configPath: this.configPath,
    });

    try {
      // Validate the new configuration before applying
      const result = this.configLoader.validateUsersConfigFile(this.configPath);

      if (!result.valid) {
        this.logger.error('Configuration reload failed - validation errors', undefined, {
          errors: result.errors,
        });
        this.emit('reload-error', new Error(`Validation failed: ${result.errors?.join(', ')}`));
        return;
      }

      if (!result.config) {
        this.logger.error('Configuration reload failed - no config returned');
        this.emit('reload-error', new Error('No configuration returned'));
        return;
      }

      // Emit the reload event with the new config
      this.emit('reload', result.config);

      this.logger.info('Configuration reloaded successfully', {
        userCount: result.config.users.length,
      });
    } catch (error) {
      this.logger.error('Configuration reload failed', error as Error);
      this.emit('reload-error', error);
    }
  }

  public isWatching(): boolean {
    return this.watcher !== null;
  }
}
