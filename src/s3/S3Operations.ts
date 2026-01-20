import {
  HeadObjectCommand,
  DeleteObjectCommand,
  CopyObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { S3Error } from '../utils/errors';
import { getLogger } from '../logging/Logger';

export interface S3ObjectMetadata {
  key: string;
  size: number;
  lastModified: Date;
  etag?: string;
  contentType?: string;
}

export interface S3ListResult {
  objects: S3ObjectMetadata[];
  directories: string[];
  isTruncated: boolean;
  continuationToken?: string;
}

export class S3Operations {
  private readonly logger = getLogger();

  constructor(
    private client: S3Client,
    private bucket: string
  ) {}

  public async headObject(key: string): Promise<S3ObjectMetadata | null> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      const response = await this.client.send(command);

      return {
        key,
        size: response.ContentLength || 0,
        lastModified: response.LastModified || new Date(),
        etag: response.ETag,
        contentType: response.ContentType,
      };
    } catch (error: any) {
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        return null;
      }

      this.logger.error('Error getting object metadata', error, {
        bucket: this.bucket,
        key,
      });

      throw new S3Error(
        `Failed to get object metadata: ${error.message}`,
        error.name || 'S3Error',
        this.bucket,
        key
      );
    }
  }

  public async listObjects(
    prefix: string,
    delimiter: string = '/',
    maxKeys: number = 1000,
    continuationToken?: string
  ): Promise<S3ListResult> {
    try {
      const command = new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix,
        Delimiter: delimiter,
        MaxKeys: maxKeys,
        ContinuationToken: continuationToken,
      });

      const response = await this.client.send(command);

      const objects: S3ObjectMetadata[] = (response.Contents || [])
        .filter((obj) => obj.Key !== prefix) // Exclude the prefix itself
        .map((obj) => ({
          key: obj.Key!,
          size: obj.Size || 0,
          lastModified: obj.LastModified || new Date(),
          etag: obj.ETag,
        }));

      const directories: string[] = (response.CommonPrefixes || []).map((prefix) => prefix.Prefix!);

      return {
        objects,
        directories,
        isTruncated: response.IsTruncated || false,
        continuationToken: response.NextContinuationToken,
      };
    } catch (error: any) {
      this.logger.error('Error listing objects', error, {
        bucket: this.bucket,
        prefix,
      });

      throw new S3Error(
        `Failed to list objects: ${error.message}`,
        error.name || 'S3Error',
        this.bucket,
        prefix
      );
    }
  }

  public async deleteObject(key: string): Promise<void> {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      await this.client.send(command);

      this.logger.debug('Object deleted', {
        bucket: this.bucket,
        key,
      });
    } catch (error: any) {
      this.logger.error('Error deleting object', error, {
        bucket: this.bucket,
        key,
      });

      throw new S3Error(
        `Failed to delete object: ${error.message}`,
        error.name || 'S3Error',
        this.bucket,
        key
      );
    }
  }

  public async deleteObjects(keys: string[]): Promise<void> {
    // Delete objects one by one (could be optimized with batch delete)
    for (const key of keys) {
      await this.deleteObject(key);
    }
  }

  public async copyObject(sourceKey: string, destinationKey: string): Promise<void> {
    try {
      const command = new CopyObjectCommand({
        Bucket: this.bucket,
        CopySource: `${this.bucket}/${sourceKey}`,
        Key: destinationKey,
      });

      await this.client.send(command);

      this.logger.debug('Object copied', {
        bucket: this.bucket,
        sourceKey,
        destinationKey,
      });
    } catch (error: any) {
      this.logger.error('Error copying object', error, {
        bucket: this.bucket,
        sourceKey,
        destinationKey,
      });

      throw new S3Error(
        `Failed to copy object: ${error.message}`,
        error.name || 'S3Error',
        this.bucket,
        sourceKey
      );
    }
  }

  public async createDirectoryMarker(key: string): Promise<void> {
    try {
      // Ensure key ends with /
      const dirKey = key.endsWith('/') ? key : `${key}/`;

      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: dirKey,
        Body: Buffer.alloc(0),
        ContentType: 'application/x-directory',
      });

      await this.client.send(command);

      this.logger.debug('Directory marker created', {
        bucket: this.bucket,
        key: dirKey,
      });
    } catch (error: any) {
      this.logger.error('Error creating directory marker', error, {
        bucket: this.bucket,
        key,
      });

      throw new S3Error(
        `Failed to create directory marker: ${error.message}`,
        error.name || 'S3Error',
        this.bucket,
        key
      );
    }
  }

  public async objectExists(key: string): Promise<boolean> {
    const metadata = await this.headObject(key);
    return metadata !== null;
  }

  public getBucket(): string {
    return this.bucket;
  }
}
