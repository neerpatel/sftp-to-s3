import { S3Client as AWSS3Client } from '@aws-sdk/client-s3';
import { getLogger } from '../logging/Logger';

export class S3ClientPool {
  private clients: Map<string, AWSS3Client>;
  private readonly logger = getLogger();

  constructor() {
    this.clients = new Map();
  }

  public getClient(region: string): AWSS3Client {
    const clientKey = region;

    if (!this.clients.has(clientKey)) {
      this.logger.debug('Creating new S3 client', { region });

      const client = new AWSS3Client({
        region,
        maxAttempts: 3,
        requestHandler: {
          requestTimeout: 30000, // 30 seconds
        },
      });

      this.clients.set(clientKey, client);
    }

    return this.clients.get(clientKey)!;
  }

  public async destroy(): Promise<void> {
    this.logger.info('Destroying S3 client pool', { clientCount: this.clients.size });

    for (const [key, client] of this.clients.entries()) {
      try {
        client.destroy();
        this.logger.debug('S3 client destroyed', { key });
      } catch (error) {
        this.logger.error('Error destroying S3 client', error as Error, { key });
      }
    }

    this.clients.clear();
  }

  public getClientCount(): number {
    return this.clients.size;
  }
}

// Global singleton instance
let globalClientPool: S3ClientPool;

export function getS3ClientPool(): S3ClientPool {
  if (!globalClientPool) {
    globalClientPool = new S3ClientPool();
  }
  return globalClientPool;
}
