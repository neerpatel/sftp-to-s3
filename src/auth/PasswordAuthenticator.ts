import * as bcrypt from 'bcrypt';
import { UserConfig } from '../config/types';
import { AuthenticationError } from '../utils/errors';
import { getLogger } from '../logging/Logger';

export class PasswordAuthenticator {
  private failedAttempts: Map<string, { count: number; lastAttempt: number }>;
  private readonly maxAttempts = 5;
  private readonly lockoutDuration = 15 * 60 * 1000; // 15 minutes
  private readonly logger = getLogger();

  constructor() {
    this.failedAttempts = new Map();
  }

  public async authenticate(user: UserConfig, password: string): Promise<boolean> {
    // Check if user is locked out
    if (this.isLockedOut(user.username)) {
      const lockoutInfo = this.failedAttempts.get(user.username);
      const remainingTime = Math.ceil(
        (this.lockoutDuration - (Date.now() - lockoutInfo!.lastAttempt)) / 1000 / 60
      );
      this.logger.warn('User locked out due to too many failed attempts', {
        username: user.username,
        remainingMinutes: remainingTime,
      });
      throw new AuthenticationError(
        `Too many failed attempts. Try again in ${remainingTime} minutes`,
        user.username,
        'password'
      );
    }

    // Verify user has password configured
    if (!user.password) {
      this.logger.error('User configured for password auth but no password hash found', undefined, {
        username: user.username,
      });
      throw new AuthenticationError('Authentication configuration error', user.username, 'password');
    }

    try {
      const isValid = await bcrypt.compare(password, user.password);

      if (isValid) {
        // Clear failed attempts on successful authentication
        this.failedAttempts.delete(user.username);
        this.logger.info('Password authentication successful', {
          username: user.username,
          method: 'password',
        });
        return true;
      } else {
        this.recordFailedAttempt(user.username);
        this.logger.warn('Password authentication failed', {
          username: user.username,
          method: 'password',
        });
        return false;
      }
    } catch (error) {
      this.logger.error('Error during password authentication', error as Error, {
        username: user.username,
      });
      throw new AuthenticationError(
        'Authentication error',
        user.username,
        'password'
      );
    }
  }

  private isLockedOut(username: string): boolean {
    const attempts = this.failedAttempts.get(username);
    if (!attempts) return false;

    // Check if lockout period has expired
    if (Date.now() - attempts.lastAttempt > this.lockoutDuration) {
      this.failedAttempts.delete(username);
      return false;
    }

    return attempts.count >= this.maxAttempts;
  }

  private recordFailedAttempt(username: string): void {
    const attempts = this.failedAttempts.get(username);

    if (attempts) {
      attempts.count++;
      attempts.lastAttempt = Date.now();
    } else {
      this.failedAttempts.set(username, {
        count: 1,
        lastAttempt: Date.now(),
      });
    }
  }

  public clearFailedAttempts(username: string): void {
    this.failedAttempts.delete(username);
  }

  public getFailedAttemptCount(username: string): number {
    return this.failedAttempts.get(username)?.count || 0;
  }
}
