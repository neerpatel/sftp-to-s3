import { UserConfigManager } from './UserConfig';
import { PasswordAuthenticator } from './PasswordAuthenticator';
import { KeyAuthenticator } from './KeyAuthenticator';
import { UserConfig } from '../config/types';
import { AuthenticationError } from '../utils/errors';
import { getLogger } from '../logging/Logger';

export interface AuthContext {
  username: string;
  method: 'password' | 'publickey';
  password?: string;
  publicKey?: Buffer;
  algorithm?: string;
}

export class AuthenticationManager {
  private userConfigManager: UserConfigManager;
  private passwordAuthenticator: PasswordAuthenticator;
  private keyAuthenticator: KeyAuthenticator;
  private readonly logger = getLogger();

  constructor(userConfigManager: UserConfigManager) {
    this.userConfigManager = userConfigManager;
    this.passwordAuthenticator = new PasswordAuthenticator();
    this.keyAuthenticator = new KeyAuthenticator();
  }

  public async authenticate(context: AuthContext): Promise<UserConfig> {
    this.logger.debug('Authentication attempt', {
      username: context.username,
      method: context.method,
    });

    // Check if user exists
    const user = this.userConfigManager.getUser(context.username);
    if (!user) {
      this.logger.warn('Authentication failed - user not found', {
        username: context.username,
        method: context.method,
      });
      throw new AuthenticationError('Authentication failed', context.username, context.method);
    }

    // Check if the requested authentication method is allowed for this user
    if (!this.isMethodAllowed(user, context.method)) {
      this.logger.warn('Authentication failed - method not allowed for user', {
        username: context.username,
        method: context.method,
        allowedMethod: user.authMethod,
      });
      throw new AuthenticationError(
        'Authentication method not allowed',
        context.username,
        context.method
      );
    }

    let isAuthenticated = false;

    // Perform authentication based on method
    if (context.method === 'password' && context.password) {
      isAuthenticated = await this.passwordAuthenticator.authenticate(user, context.password);
    } else if (context.method === 'publickey' && context.publicKey && context.algorithm) {
      isAuthenticated = this.keyAuthenticator.authenticate(
        user,
        context.publicKey,
        context.algorithm
      );
    } else {
      this.logger.error('Invalid authentication context - missing required fields', undefined, {
        username: context.username,
        method: context.method,
      });
      throw new AuthenticationError(
        'Invalid authentication context',
        context.username,
        context.method
      );
    }

    if (!isAuthenticated) {
      this.logger.warn('Authentication failed - invalid credentials', {
        username: context.username,
        method: context.method,
      });
      throw new AuthenticationError('Authentication failed', context.username, context.method);
    }

    this.logger.info('User authenticated successfully', {
      username: context.username,
      method: context.method,
      authMethod: user.authMethod,
    });

    return user;
  }

  private isMethodAllowed(user: UserConfig, method: 'password' | 'publickey'): boolean {
    switch (user.authMethod) {
      case 'password':
        return method === 'password';
      case 'publickey':
        return method === 'publickey';
      case 'both':
        return true; // Both methods allowed
      default:
        return false;
    }
  }

  public getUserConfigManager(): UserConfigManager {
    return this.userConfigManager;
  }

  public getPasswordAuthenticator(): PasswordAuthenticator {
    return this.passwordAuthenticator;
  }

  public getKeyAuthenticator(): KeyAuthenticator {
    return this.keyAuthenticator;
  }
}
