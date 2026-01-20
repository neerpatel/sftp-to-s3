import { utils } from 'ssh2-streams';

const { parseKey } = utils;
import { UserConfig } from '../config/types';
import { AuthenticationError } from '../utils/errors';
import { getLogger } from '../logging/Logger';

export class KeyAuthenticator {
  private readonly logger = getLogger();

  public authenticate(user: UserConfig, publicKey: Buffer, algorithm: string): boolean {
    // Verify user has public keys configured
    if (!user.publicKeys || user.publicKeys.length === 0) {
      this.logger.error('User configured for key auth but no public keys found', undefined, {
        username: user.username,
      });
      throw new AuthenticationError(
        'Authentication configuration error',
        user.username,
        'publickey'
      );
    }

    try {
      // Parse the incoming public key
      const incomingKey = parseKey(publicKey);
      if (incomingKey instanceof Error) {
        this.logger.warn('Failed to parse incoming public key', {
          username: user.username,
          error: incomingKey.message,
        });
        return false;
      }

      // Check against all configured public keys
      for (const configuredKeyStr of user.publicKeys) {
        try {
          const configuredKey = parseKey(configuredKeyStr);
          if (configuredKey instanceof Error) {
            this.logger.warn('Failed to parse configured public key', {
              username: user.username,
              error: configuredKey.message,
            });
            continue;
          }

          // Compare keys
          if (this.keysMatch(incomingKey, configuredKey, algorithm)) {
            this.logger.info('Public key authentication successful', {
              username: user.username,
              method: 'publickey',
              algorithm,
            });
            return true;
          }
        } catch (error) {
          this.logger.warn('Error comparing public keys', {
            username: user.username,
            error: (error as Error).message,
          });
          continue;
        }
      }

      this.logger.warn('Public key authentication failed - no matching keys', {
        username: user.username,
        method: 'publickey',
        algorithm,
      });
      return false;
    } catch (error) {
      this.logger.error('Error during public key authentication', error as Error, {
        username: user.username,
      });
      throw new AuthenticationError(
        'Authentication error',
        user.username,
        'publickey'
      );
    }
  }

  private keysMatch(key1: any, key2: any, _algorithm: string): boolean {
    // Both keys must be the same type
    if (key1.type !== key2.type) {
      return false;
    }

    // Compare the public key data
    if (key1.type === 'ssh-rsa') {
      return (
        key1.publicExponent?.equals(key2.publicExponent) &&
        key1.publicModulus?.equals(key2.publicModulus)
      );
    } else if (key1.type === 'ssh-ed25519') {
      return key1.pubKey?.equals(key2.pubKey);
    } else if (key1.type.startsWith('ecdsa-sha2-')) {
      return key1.pubKey?.equals(key2.pubKey);
    }

    // Fallback: compare raw key data if available
    if (key1.publicKey && key2.publicKey) {
      return key1.publicKey.equals(key2.publicKey);
    }

    return false;
  }

  public validatePublicKey(publicKeyStr: string): boolean {
    try {
      const parsedKey = parseKey(publicKeyStr);
      return !(parsedKey instanceof Error);
    } catch {
      return false;
    }
  }
}
