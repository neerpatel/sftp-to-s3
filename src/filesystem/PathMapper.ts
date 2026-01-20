import { FileSystemError } from '../utils/errors';

export class PathMapper {
  private readonly prefix: string;

  constructor(prefix: string) {
    // Normalize prefix: remove leading/trailing slashes
    this.prefix = prefix.replace(/^\/+|\/+$/g, '');
  }

  /**
   * Convert SFTP path to S3 key
   */
  public toS3Key(sftpPath: string): string {
    // Normalize and validate the path
    const normalized = this.normalizePath(sftpPath);

    // Combine with prefix
    if (this.prefix) {
      if (normalized === '') {
        return this.prefix;
      }
      return `${this.prefix}/${normalized}`;
    }

    return normalized;
  }

  /**
   * Convert S3 key to SFTP path
   */
  public toSFTPPath(s3Key: string): string {
    // Remove prefix if present
    if (this.prefix && s3Key.startsWith(this.prefix + '/')) {
      const withoutPrefix = s3Key.substring(this.prefix.length + 1);
      return '/' + withoutPrefix;
    }

    if (this.prefix && s3Key === this.prefix) {
      return '/';
    }

    return '/' + s3Key;
  }

  /**
   * Normalize SFTP path and validate for security
   */
  private normalizePath(sftpPath: string): string {
    // Remove leading slash
    let normalized = sftpPath.replace(/^\/+/, '');

    // Resolve relative paths (., ..)
    const parts = normalized.split('/').filter((part) => part.length > 0);
    const resolved: string[] = [];

    for (const part of parts) {
      if (part === '..') {
        // Don't allow traversal above root
        if (resolved.length > 0) {
          resolved.pop();
        }
      } else if (part !== '.') {
        resolved.push(part);
      }
    }

    normalized = resolved.join('/');

    // Validate: no null bytes, no absolute paths after normalization
    if (normalized.includes('\0')) {
      throw new FileSystemError('Invalid path: contains null bytes', sftpPath);
    }

    return normalized;
  }

  /**
   * Get parent path
   */
  public getParentPath(sftpPath: string): string {
    const normalized = this.normalizePath(sftpPath);
    if (!normalized || normalized === '') {
      return '/';
    }

    const parts = normalized.split('/');
    parts.pop();

    if (parts.length === 0) {
      return '/';
    }

    return '/' + parts.join('/');
  }

  /**
   * Get filename from path
   */
  public getBasename(sftpPath: string): string {
    const normalized = this.normalizePath(sftpPath);
    if (!normalized || normalized === '') {
      return '';
    }

    const parts = normalized.split('/');
    return parts[parts.length - 1];
  }

  /**
   * Join paths
   */
  public join(...paths: string[]): string {
    const joined = paths.join('/');
    return '/' + this.normalizePath(joined);
  }

  /**
   * Check if path is root
   */
  public isRoot(sftpPath: string): boolean {
    const normalized = this.normalizePath(sftpPath);
    return normalized === '';
  }

  public getPrefix(): string {
    return this.prefix;
  }
}
