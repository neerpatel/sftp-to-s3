import pino from 'pino';
import { LogContext, LoggerInterface } from './types';

export class Logger implements LoggerInterface {
  private logger: pino.Logger;

  constructor(level: string = 'info', format: 'json' | 'pretty' = 'json') {
    const options: pino.LoggerOptions = {
      level,
      formatters: {
        level: (label) => {
          return { level: label };
        },
      },
      redact: {
        paths: ['password', 'publicKeys', '*.password', '*.publicKeys'],
        remove: true,
      },
    };

    if (format === 'pretty') {
      this.logger = pino(
        options,
        pino.transport({
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        })
      );
    } else {
      this.logger = pino(options);
    }
  }

  private sanitizeContext(context?: LogContext): LogContext {
    if (!context) return {};

    const sanitized = { ...context };

    // Remove sensitive fields
    delete sanitized.password;
    delete sanitized.publicKeys;

    return sanitized;
  }

  trace(message: string, context?: LogContext): void {
    this.logger.trace(this.sanitizeContext(context), message);
  }

  debug(message: string, context?: LogContext): void {
    this.logger.debug(this.sanitizeContext(context), message);
  }

  info(message: string, context?: LogContext): void {
    this.logger.info(this.sanitizeContext(context), message);
  }

  warn(message: string, context?: LogContext): void {
    this.logger.warn(this.sanitizeContext(context), message);
  }

  error(message: string, error?: Error, context?: LogContext): void {
    const logContext = this.sanitizeContext(context);
    if (error) {
      this.logger.error(
        {
          ...logContext,
          err: {
            message: error.message,
            stack: error.stack,
            name: error.name,
          },
        },
        message
      );
    } else {
      this.logger.error(logContext, message);
    }
  }

  fatal(message: string, error?: Error, context?: LogContext): void {
    const logContext = this.sanitizeContext(context);
    if (error) {
      this.logger.fatal(
        {
          ...logContext,
          err: {
            message: error.message,
            stack: error.stack,
            name: error.name,
          },
        },
        message
      );
    } else {
      this.logger.fatal(logContext, message);
    }
  }

  child(bindings: LogContext): Logger {
    const childLogger = new Logger();
    childLogger.logger = this.logger.child(this.sanitizeContext(bindings));
    return childLogger;
  }
}

let globalLogger: Logger;

export function initializeLogger(level: string = 'info', format: 'json' | 'pretty' = 'json'): Logger {
  globalLogger = new Logger(level, format);
  return globalLogger;
}

export function getLogger(): Logger {
  if (!globalLogger) {
    globalLogger = new Logger();
  }
  return globalLogger;
}
