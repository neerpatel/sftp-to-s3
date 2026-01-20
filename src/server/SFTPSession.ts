import { SFTPStream } from 'ssh2-streams';
import { UserConfig } from '../config/types';
import { VirtualFileSystem } from '../filesystem/VirtualFileSystem';
import { S3FileSystemAdapter } from '../filesystem/S3FileSystemAdapter';
import { PathMapper } from '../filesystem/PathMapper';
import { S3Operations } from '../s3/S3Operations';
import { S3StreamUploader } from '../s3/S3StreamUploader';
import { S3StreamDownloader } from '../s3/S3StreamDownloader';
import { getS3ClientPool } from '../s3/S3Client';
import { SFTPStreamHandler } from '../server/SFTPStreamHandler';
import { getLogger } from '../logging/Logger';

export class SFTPSession {
  private readonly logger = getLogger();
  private readonly vfs: VirtualFileSystem;
  // Handler sets up event listeners on construction - kept as field to maintain reference
  // @ts-expect-error - Handler needs to be kept alive but is not directly accessed
  private readonly _handler: SFTPStreamHandler;

  constructor(sftpStream: SFTPStream, user: UserConfig, clientId: string) {
    this.logger = this.logger.child({ username: user.username, clientId });

    // Initialize S3 components
    const s3Client = getS3ClientPool().getClient(user.s3.region);
    const s3Operations = new S3Operations(s3Client, user.s3.bucket);
    const uploader = new S3StreamUploader(s3Client);
    const downloader = new S3StreamDownloader(s3Client);

    // Initialize filesystem components
    const pathMapper = new PathMapper(user.s3.prefix);
    const adapter = new S3FileSystemAdapter(
      s3Operations,
      uploader,
      downloader,
      pathMapper,
      user.permissions
    );

    this.vfs = new VirtualFileSystem(adapter);

    // Initialize SFTP handler
    this._handler = new SFTPStreamHandler(sftpStream, this.vfs, user.username);

    this.logger.info('SFTP session initialized', {
      bucket: user.s3.bucket,
      prefix: user.s3.prefix,
      region: user.s3.region,
      permissions: user.permissions,
    });
  }

  public cleanup(): void {
    this.logger.info('Cleaning up SFTP session');
    this.vfs.closeAllHandles();
  }
}
