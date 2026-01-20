import { Readable, Writable, PassThrough } from 'stream';
import NodeCache from 'node-cache';
import { FileSystemAdapter, FileAttributes, DirectoryEntry } from './FileSystemAdapter';
import { PathMapper } from './PathMapper';
import { S3Operations } from '../s3/S3Operations';
import { S3StreamUploader } from '../s3/S3StreamUploader';
import { S3StreamDownloader } from '../s3/S3StreamDownloader';
import { FileSystemError } from '../utils/errors';
import { getLogger } from '../logging/Logger';
import { UserPermissions } from '../config/types';

export class S3FileSystemAdapter implements FileSystemAdapter {
  private readonly logger = getLogger();
  private readonly metadataCache: NodeCache;
  private readonly pathMapper: PathMapper;
  private readonly s3Operations: S3Operations;
  private readonly uploader: S3StreamUploader;
  private readonly downloader: S3StreamDownloader;
  private readonly permissions: UserPermissions;

  constructor(
    s3Operations: S3Operations,
    uploader: S3StreamUploader,
    downloader: S3StreamDownloader,
    pathMapper: PathMapper,
    permissions: UserPermissions
  ) {
    this.s3Operations = s3Operations;
    this.uploader = uploader;
    this.downloader = downloader;
    this.pathMapper = pathMapper;
    this.permissions = permissions;

    // Cache metadata for 60 seconds
    this.metadataCache = new NodeCache({ stdTTL: 60 });
  }

  public async stat(path: string): Promise<FileAttributes | null> {
    const cacheKey = `stat:${path}`;
    const cached = this.metadataCache.get<FileAttributes>(cacheKey);
    if (cached) {
      return cached;
    }

    const s3Key = this.pathMapper.toS3Key(path);

    this.logger.debug('Getting file attributes', { path, s3Key });

    // Check if it's a directory
    if (await this.isDirectory(path)) {
      const attrs: FileAttributes = {
        mode: 0o040755, // Directory
        size: 0,
        uid: 1001,
        gid: 1001,
        atime: Math.floor(Date.now() / 1000),
        mtime: Math.floor(Date.now() / 1000),
      };
      this.metadataCache.set(cacheKey, attrs);
      return attrs;
    }

    // Check if it's a file
    const metadata = await this.s3Operations.headObject(s3Key);
    if (!metadata) {
      return null;
    }

    const attrs: FileAttributes = {
      mode: 0o0100644, // Regular file
      size: metadata.size,
      uid: 1001,
      gid: 1001,
      atime: Math.floor(metadata.lastModified.getTime() / 1000),
      mtime: Math.floor(metadata.lastModified.getTime() / 1000),
    };

    this.metadataCache.set(cacheKey, attrs);
    return attrs;
  }

  public async readdir(path: string): Promise<DirectoryEntry[]> {
    if (!this.permissions.allowRead) {
      throw new FileSystemError('Read permission denied', path, 'readdir');
    }

    const s3Prefix = this.pathMapper.toS3Key(path);
    const prefix = s3Prefix ? `${s3Prefix}/` : '';

    this.logger.debug('Reading directory', { path, s3Prefix: prefix });

    const result = await this.s3Operations.listObjects(prefix, '/', 1000);

    const entries: DirectoryEntry[] = [];

    // Add directories (common prefixes)
    for (const dirPrefix of result.directories) {
      const dirName = dirPrefix.slice(prefix.length).replace(/\/$/, '');
      if (!dirName) continue;

      entries.push({
        filename: dirName,
        longname: this.formatLongname(dirName, true, 0, new Date()),
        attrs: {
          mode: 0o040755, // Directory
          size: 0,
          uid: 1001,
          gid: 1001,
          atime: Math.floor(Date.now() / 1000),
          mtime: Math.floor(Date.now() / 1000),
        },
      });
    }

    // Add files
    for (const obj of result.objects) {
      const filename = obj.key.slice(prefix.length);
      if (!filename || filename.endsWith('/')) continue;

      entries.push({
        filename,
        longname: this.formatLongname(filename, false, obj.size, obj.lastModified),
        attrs: {
          mode: 0o0100644, // Regular file
          size: obj.size,
          uid: 1001,
          gid: 1001,
          atime: Math.floor(obj.lastModified.getTime() / 1000),
          mtime: Math.floor(obj.lastModified.getTime() / 1000),
        },
      });
    }

    return entries;
  }

  public async createReadStream(path: string, start?: number, end?: number): Promise<Readable> {
    if (!this.permissions.allowRead) {
      throw new FileSystemError('Read permission denied', path, 'createReadStream');
    }

    const s3Key = this.pathMapper.toS3Key(path);

    this.logger.debug('Creating read stream', { path, s3Key, start, end });

    const stream = await this.downloader.download({
      bucket: this.s3Operations.getBucket(),
      key: s3Key,
      start,
      end,
    });

    return stream;
  }

  public async createWriteStream(path: string): Promise<Writable> {
    if (!this.permissions.allowWrite) {
      throw new FileSystemError('Write permission denied', path, 'createWriteStream');
    }

    const s3Key = this.pathMapper.toS3Key(path);

    this.logger.debug('Creating write stream', { path, s3Key });

    // Create a PassThrough stream that will be piped to S3
    const passThrough = new PassThrough();

    // Start upload in background
    this.uploader
      .upload(passThrough, {
        bucket: this.s3Operations.getBucket(),
        key: s3Key,
      })
      .then(() => {
        this.logger.info('File upload completed', { path, s3Key });
        // Invalidate cache
        this.metadataCache.del(`stat:${path}`);
      })
      .catch((error) => {
        this.logger.error('File upload failed', error, { path, s3Key });
        passThrough.destroy(error);
      });

    return passThrough;
  }

  public async unlink(path: string): Promise<void> {
    if (!this.permissions.allowDelete) {
      throw new FileSystemError('Delete permission denied', path, 'unlink');
    }

    const s3Key = this.pathMapper.toS3Key(path);

    this.logger.debug('Deleting file', { path, s3Key });

    await this.s3Operations.deleteObject(s3Key);

    // Invalidate cache
    this.metadataCache.del(`stat:${path}`);
  }

  public async mkdir(path: string): Promise<void> {
    if (!this.permissions.allowWrite) {
      throw new FileSystemError('Write permission denied', path, 'mkdir');
    }

    const s3Key = this.pathMapper.toS3Key(path);

    this.logger.debug('Creating directory', { path, s3Key });

    await this.s3Operations.createDirectoryMarker(s3Key);

    // Invalidate cache
    this.metadataCache.del(`stat:${path}`);
  }

  public async rmdir(path: string): Promise<void> {
    if (!this.permissions.allowDelete) {
      throw new FileSystemError('Delete permission denied', path, 'rmdir');
    }

    const s3Key = this.pathMapper.toS3Key(path);
    const prefix = s3Key ? `${s3Key}/` : '';

    this.logger.debug('Removing directory', { path, s3Key });

    // Check if directory is empty
    const result = await this.s3Operations.listObjects(prefix, '/', 10);
    if (result.objects.length > 0 || result.directories.length > 0) {
      throw new FileSystemError('Directory not empty', path, 'rmdir');
    }

    // Delete directory marker
    await this.s3Operations.deleteObject(prefix);

    // Invalidate cache
    this.metadataCache.del(`stat:${path}`);
  }

  public async rename(oldPath: string, newPath: string): Promise<void> {
    if (!this.permissions.allowWrite) {
      throw new FileSystemError('Write permission denied', oldPath, 'rename');
    }

    const oldS3Key = this.pathMapper.toS3Key(oldPath);
    const newS3Key = this.pathMapper.toS3Key(newPath);

    this.logger.debug('Renaming file', { oldPath, newPath, oldS3Key, newS3Key });

    // Copy to new location
    await this.s3Operations.copyObject(oldS3Key, newS3Key);

    // Delete old location
    await this.s3Operations.deleteObject(oldS3Key);

    // Invalidate cache
    this.metadataCache.del(`stat:${oldPath}`);
    this.metadataCache.del(`stat:${newPath}`);
  }

  public async exists(path: string): Promise<boolean> {
    const attrs = await this.stat(path);
    return attrs !== null;
  }

  private async isDirectory(path: string): Promise<boolean> {
    if (this.pathMapper.isRoot(path)) {
      return true;
    }

    const s3Key = this.pathMapper.toS3Key(path);
    const dirKey = s3Key.endsWith('/') ? s3Key : `${s3Key}/`;

    // Check if directory marker exists
    const metadata = await this.s3Operations.headObject(dirKey);
    if (metadata) {
      return true;
    }

    // Check if any objects exist with this prefix (implicit directory)
    const result = await this.s3Operations.listObjects(dirKey, '/', 1);
    return result.objects.length > 0 || result.directories.length > 0;
  }

  private formatLongname(
    filename: string,
    isDirectory: boolean,
    size: number,
    modTime: Date
  ): string {
    const permissions = isDirectory ? 'drwxr-xr-x' : '-rw-r--r--';
    const nlinks = '1';
    const owner = 'sftpuser';
    const group = 'sftpuser';
    const sizeStr = size.toString().padStart(8, ' ');

    // Format date like: Jan 01 12:00
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[modTime.getMonth()];
    const day = modTime.getDate().toString().padStart(2, ' ');
    const hours = modTime.getHours().toString().padStart(2, '0');
    const minutes = modTime.getMinutes().toString().padStart(2, '0');
    const dateStr = `${month} ${day} ${hours}:${minutes}`;

    return `${permissions} ${nlinks} ${owner} ${group} ${sizeStr} ${dateStr} ${filename}`;
  }
}
