import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { Readable } from 'stream';
import { getLogger } from '../logging/Logger';
import { S3Error } from '../utils/errors';

export interface DownloadOptions {
  bucket: string;
  key: string;
  start?: number;
  end?: number;
}

export class S3StreamDownloader {
  private readonly logger = getLogger();

  constructor(private client: S3Client) {}

  public async download(options: DownloadOptions): Promise<Readable> {
    try {
      const params: any = {
        Bucket: options.bucket,
        Key: options.key,
      };

      // Add byte range if specified
      if (options.start !== undefined || options.end !== undefined) {
        const start = options.start || 0;
        const end = options.end !== undefined ? options.end : '';
        params.Range = `bytes=${start}-${end}`;

        this.logger.debug('Downloading S3 object with byte range', {
          bucket: options.bucket,
          key: options.key,
          range: params.Range,
        });
      } else {
        this.logger.debug('Downloading S3 object', {
          bucket: options.bucket,
          key: options.key,
        });
      }

      const command = new GetObjectCommand(params);
      const response = await this.client.send(command);

      if (!response.Body) {
        throw new Error('S3 response body is empty');
      }

      // Convert the response body to a readable stream
      const stream = response.Body as Readable;

      // Log when stream ends
      stream.on('end', () => {
        this.logger.debug('S3 download stream ended', {
          bucket: options.bucket,
          key: options.key,
        });
      });

      stream.on('error', (error) => {
        this.logger.error('S3 download stream error', error, {
          bucket: options.bucket,
          key: options.key,
        });
      });

      return stream;
    } catch (error: any) {
      if (error.name === 'NoSuchKey' || error.$metadata?.httpStatusCode === 404) {
        throw new S3Error('Object not found', 'NoSuchKey', options.bucket, options.key);
      }

      this.logger.error('S3 download failed', error, {
        bucket: options.bucket,
        key: options.key,
      });

      throw new S3Error(
        `Failed to download from S3: ${error.message}`,
        error.name || 'S3DownloadError',
        options.bucket,
        options.key
      );
    }
  }

  public async downloadToBuffer(options: DownloadOptions): Promise<Buffer> {
    const stream = await this.download(options);

    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];

      stream.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });

      stream.on('end', () => {
        resolve(Buffer.concat(chunks));
      });

      stream.on('error', (error) => {
        reject(error);
      });
    });
  }

  public async downloadRange(
    bucket: string,
    key: string,
    start: number,
    length: number
  ): Promise<Buffer> {
    const end = start + length - 1;
    return this.downloadToBuffer({ bucket, key, start, end });
  }
}
