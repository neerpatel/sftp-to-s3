import { S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { Readable } from 'stream';
import { getLogger } from '../logging/Logger';
import { S3Error } from '../utils/errors';

export interface UploadOptions {
  bucket: string;
  key: string;
  contentType?: string;
  metadata?: Record<string, string>;
}

export class S3StreamUploader {
  private readonly logger = getLogger();
  private readonly partSize: number;
  private readonly queueSize: number;

  constructor(
    private client: S3Client,
    partSize: number = 5 * 1024 * 1024, // 5MB default
    queueSize: number = 4
  ) {
    this.partSize = partSize;
    this.queueSize = queueSize;
  }

  public async upload(stream: Readable, options: UploadOptions): Promise<void> {
    const startTime = Date.now();

    try {
      this.logger.debug('Starting S3 upload', {
        bucket: options.bucket,
        key: options.key,
        partSize: this.partSize,
      });

      const upload = new Upload({
        client: this.client,
        params: {
          Bucket: options.bucket,
          Key: options.key,
          Body: stream,
          ContentType: options.contentType || 'application/octet-stream',
          Metadata: options.metadata,
        },
        partSize: this.partSize,
        queueSize: this.queueSize,
        leavePartsOnError: false, // Clean up on failure
      });

      // Track progress
      upload.on('httpUploadProgress', (progress) => {
        if (progress.loaded && progress.total) {
          const percentComplete = Math.round((progress.loaded / progress.total) * 100);
          this.logger.trace('Upload progress', {
            bucket: options.bucket,
            key: options.key,
            loaded: progress.loaded,
            total: progress.total,
            percentComplete,
          });
        }
      });

      await upload.done();

      const duration = Date.now() - startTime;
      this.logger.info('S3 upload completed', {
        bucket: options.bucket,
        key: options.key,
        duration,
      });
    } catch (error: any) {
      const duration = Date.now() - startTime;
      this.logger.error('S3 upload failed', error, {
        bucket: options.bucket,
        key: options.key,
        duration,
      });

      throw new S3Error(
        `Failed to upload to S3: ${error.message}`,
        error.name || 'S3UploadError',
        options.bucket,
        options.key
      );
    }
  }

  public async uploadBuffer(buffer: Buffer, options: UploadOptions): Promise<void> {
    const stream = Readable.from(buffer);
    await this.upload(stream, options);
  }

  public getPartSize(): number {
    return this.partSize;
  }
}
