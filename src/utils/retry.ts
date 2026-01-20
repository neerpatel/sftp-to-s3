import { getLogger } from '../logging/Logger';

export interface RetryOptions {
  maxAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
  retryableErrors?: string[];
}

export const DEFAULT_RETRY_OPTIONS: RetryOptions = {
  maxAttempts: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
  retryableErrors: [
    'ECONNRESET',
    'ETIMEDOUT',
    'ENOTFOUND',
    'ENETUNREACH',
    'RequestTimeout',
    'SlowDown',
    'ServiceUnavailable',
  ],
};

export class RetryHelper {
  private readonly logger = getLogger();

  public async retry<T>(
    operation: () => Promise<T>,
    options: Partial<RetryOptions> = {},
    context?: Record<string, any>
  ): Promise<T> {
    const opts = { ...DEFAULT_RETRY_OPTIONS, ...options };
    let lastError: Error | undefined;
    let delay = opts.initialDelayMs;

    for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
      try {
        this.logger.debug('Executing operation', {
          attempt,
          maxAttempts: opts.maxAttempts,
          ...context,
        });

        return await operation();
      } catch (error) {
        lastError = error as Error;

        // Check if error is retryable
        const isRetryable = this.isRetryableError(error as Error, opts.retryableErrors);

        if (!isRetryable || attempt === opts.maxAttempts) {
          this.logger.warn('Operation failed, not retrying', {
            attempt,
            error: (error as Error).message,
            isRetryable,
            ...context,
          });
          throw error;
        }

        this.logger.warn('Operation failed, will retry', {
          attempt,
          maxAttempts: opts.maxAttempts,
          delayMs: delay,
          error: (error as Error).message,
          ...context,
        });

        // Wait before retrying
        await this.sleep(delay);

        // Exponential backoff
        delay = Math.min(delay * opts.backoffMultiplier, opts.maxDelayMs);
      }
    }

    throw lastError;
  }

  private isRetryableError(error: Error, retryableErrors?: string[]): boolean {
    if (!retryableErrors) {
      return false;
    }

    const errorCode = (error as any).code;
    const errorName = error.name;
    const errorMessage = error.message;

    return retryableErrors.some(
      (retryable) =>
        errorCode === retryable ||
        errorName === retryable ||
        errorMessage.includes(retryable)
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

export const retryHelper = new RetryHelper();
