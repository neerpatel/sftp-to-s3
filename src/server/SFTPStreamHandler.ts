import { SFTPStream } from 'ssh2-streams';

const { STATUS_CODE } = SFTPStream;
import { VirtualFileSystem } from '../filesystem/VirtualFileSystem';
import { getLogger } from '../logging/Logger';

export class SFTPStreamHandler {
  private readonly logger = getLogger();
  private readonly vfs: VirtualFileSystem;
  private readonly username: string;
  private readonly stream: SFTPStream;

  constructor(sftpStream: SFTPStream, vfs: VirtualFileSystem, username: string) {
    this.vfs = vfs;
    this.username = username;
    this.stream = sftpStream;

    this.setupHandlers(sftpStream);
  }

  private setupHandlers(sftpStream: SFTPStream): void {
    sftpStream.on('OPEN', this.handleOpen.bind(this));
    sftpStream.on('READ', this.handleRead.bind(this));
    sftpStream.on('WRITE', this.handleWrite.bind(this));
    sftpStream.on('FSTAT', this.handleFstat.bind(this));
    sftpStream.on('FSETSTAT', this.handleFsetstat.bind(this));
    sftpStream.on('CLOSE', this.handleClose.bind(this));
    sftpStream.on('OPENDIR', this.handleOpendir.bind(this));
    sftpStream.on('READDIR', this.handleReaddir.bind(this));
    sftpStream.on('LSTAT', this.handleLstat.bind(this));
    sftpStream.on('STAT', this.handleStat.bind(this));
    sftpStream.on('REMOVE', this.handleRemove.bind(this));
    sftpStream.on('RMDIR', this.handleRmdir.bind(this));
    sftpStream.on('REALPATH', this.handleRealpath.bind(this));
    sftpStream.on('READLINK', this.handleReadlink.bind(this));
    sftpStream.on('SETSTAT', this.handleSetstat.bind(this));
    sftpStream.on('MKDIR', this.handleMkdir.bind(this));
    sftpStream.on('RENAME', this.handleRename.bind(this));
    sftpStream.on('SYMLINK', this.handleSymlink.bind(this));
  }

  private async handleOpen(reqId: number, filename: string, flags: number, _attrs: any): Promise<void> {
    try {
      this.logger.debug('OPEN', { reqId, filename, flags, username: this.username });

      const handle = await this.vfs.open(filename, flags);
      this.sftpStream.handle(reqId, handle);

      this.logger.info('File opened', { filename, username: this.username });
    } catch (error) {
      this.logger.error('OPEN failed', error as Error, { filename, username: this.username });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private async handleRead(
    reqId: number,
    handle: Buffer,
    offset: number,
    length: number
  ): Promise<void> {
    try {
      this.logger.trace('READ', { reqId, offset, length, username: this.username });

      const data = await this.vfs.read(handle, length, offset);

      if (data.length === 0) {
        this.sftpStream.status(reqId, STATUS_CODE.EOF);
      } else {
        this.sftpStream.data(reqId, data);
      }
    } catch (error) {
      this.logger.error('READ failed', error as Error, { username: this.username });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private async handleWrite(
    reqId: number,
    handle: Buffer,
    offset: number,
    data: Buffer
  ): Promise<void> {
    try {
      this.logger.trace('WRITE', {
        reqId,
        offset,
        length: data.length,
        username: this.username,
      });

      await this.vfs.write(handle, data, offset);
      this.sftpStream.status(reqId, STATUS_CODE.OK);
    } catch (error) {
      this.logger.error('WRITE failed', error as Error, { username: this.username });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private async handleClose(reqId: number, handle: Buffer): Promise<void> {
    try {
      this.logger.debug('CLOSE', { reqId, username: this.username });

      await this.vfs.close(handle);
      this.sftpStream.status(reqId, STATUS_CODE.OK);
    } catch (error) {
      this.logger.error('CLOSE failed', error as Error, { username: this.username });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private async handleOpendir(reqId: number, path: string): Promise<void> {
    try {
      this.logger.debug('OPENDIR', { reqId, path, username: this.username });

      // Return a directory handle (just use the path as handle)
      const handle = Buffer.from(path);
      this.sftpStream.handle(reqId, handle);
    } catch (error) {
      this.logger.error('OPENDIR failed', error as Error, { path, username: this.username });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private async handleReaddir(reqId: number, handle: Buffer): Promise<void> {
    try {
      const path = handle.toString();
      this.logger.debug('READDIR', { reqId, path, username: this.username });

      const entries = await this.vfs.readdir(path);

      if (entries.length === 0) {
        this.sftpStream.status(reqId, STATUS_CODE.EOF);
      } else {
        this.sftpStream.name(reqId, entries);
      }
    } catch (error) {
      this.logger.error('READDIR failed', error as Error, { username: this.username });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private async handleStat(reqId: number, path: string): Promise<void> {
    try {
      this.logger.debug('STAT', { reqId, path, username: this.username });

      const attrs = await this.vfs.stat(path);

      if (attrs) {
        this.sftpStream.attrs(reqId, attrs);
      } else {
        this.sftpStream.status(reqId, STATUS_CODE.NO_SUCH_FILE);
      }
    } catch (error) {
      this.logger.error('STAT failed', error as Error, { path, username: this.username });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private async handleLstat(reqId: number, path: string): Promise<void> {
    // For S3, lstat is the same as stat (no symlinks)
    await this.handleStat(reqId, path);
  }

  private async handleFstat(reqId: number, _handle: Buffer): Promise<void> {
    try {
      this.logger.debug('FSTAT', { reqId, username: this.username });

      // We don't track file attributes per handle, return dummy attrs
      const attrs = {
        mode: 0o0100644,
        uid: 1001,
        gid: 1001,
        size: 0,
        atime: Math.floor(Date.now() / 1000),
        mtime: Math.floor(Date.now() / 1000),
      };

      this.sftpStream.attrs(reqId, attrs);
    } catch (error) {
      this.logger.error('FSTAT failed', error as Error, { username: this.username });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private handleSetstat(reqId: number, path: string, _attrs: any): void {
    this.logger.debug('SETSTAT (not implemented)', { reqId, path, username: this.username });
    // S3 doesn't support changing attributes
    this.sftpStream.status(reqId, STATUS_CODE.OK);
  }

  private handleFsetstat(reqId: number, _handle: Buffer, _attrs: any): void {
    this.logger.debug('FSETSTAT (not implemented)', { reqId, username: this.username });
    // S3 doesn't support changing attributes
    this.sftpStream.status(reqId, STATUS_CODE.OK);
  }

  private async handleRemove(reqId: number, path: string): Promise<void> {
    try {
      this.logger.debug('REMOVE', { reqId, path, username: this.username });

      await this.vfs.unlink(path);
      this.sftpStream.status(reqId, STATUS_CODE.OK);

      this.logger.info('File removed', { path, username: this.username });
    } catch (error) {
      this.logger.error('REMOVE failed', error as Error, { path, username: this.username });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private async handleMkdir(reqId: number, path: string, _attrs: any): Promise<void> {
    try {
      this.logger.debug('MKDIR', { reqId, path, username: this.username });

      await this.vfs.mkdir(path);
      this.sftpStream.status(reqId, STATUS_CODE.OK);

      this.logger.info('Directory created', { path, username: this.username });
    } catch (error) {
      this.logger.error('MKDIR failed', error as Error, { path, username: this.username });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private async handleRmdir(reqId: number, path: string): Promise<void> {
    try {
      this.logger.debug('RMDIR', { reqId, path, username: this.username });

      await this.vfs.rmdir(path);
      this.sftpStream.status(reqId, STATUS_CODE.OK);

      this.logger.info('Directory removed', { path, username: this.username });
    } catch (error) {
      this.logger.error('RMDIR failed', error as Error, { path, username: this.username });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private async handleRename(reqId: number, oldPath: string, newPath: string): Promise<void> {
    try {
      this.logger.debug('RENAME', { reqId, oldPath, newPath, username: this.username });

      await this.vfs.rename(oldPath, newPath);
      this.sftpStream.status(reqId, STATUS_CODE.OK);

      this.logger.info('File renamed', { oldPath, newPath, username: this.username });
    } catch (error) {
      this.logger.error('RENAME failed', error as Error, {
        oldPath,
        newPath,
        username: this.username,
      });
      this.sftpStream.status(reqId, STATUS_CODE.FAILURE);
    }
  }

  private handleRealpath(reqId: number, path: string): void {
    this.logger.debug('REALPATH', { reqId, path, username: this.username });

    // Normalize path - handle '.' as root
    let normalized = path;
    if (path === '.' || path === '') {
      normalized = '/';
    } else if (!path.startsWith('/')) {
      normalized = '/' + path;
    }

    this.sftpStream.name(reqId, [
      {
        filename: normalized,
        longname: normalized,
        attrs: {
          mode: 0o040755,
          uid: 1001,
          gid: 1001,
          size: 0,
          atime: Math.floor(Date.now() / 1000),
          mtime: Math.floor(Date.now() / 1000),
        },
      },
    ]);
  }

  private handleReadlink(reqId: number, path: string): void {
    this.logger.debug('READLINK (not supported)', { reqId, path, username: this.username });
    // S3 doesn't support symlinks
    this.sftpStream.status(reqId, STATUS_CODE.OP_UNSUPPORTED);
  }

  private handleSymlink(reqId: number, targetPath: string, linkPath: string): void {
    this.logger.debug('SYMLINK (not supported)', {
      reqId,
      targetPath,
      linkPath,
      username: this.username,
    });
    // S3 doesn't support symlinks
    this.sftpStream.status(reqId, STATUS_CODE.OP_UNSUPPORTED);
  }

  private get sftpStream(): SFTPStream {
    return this.stream;
  }
}
