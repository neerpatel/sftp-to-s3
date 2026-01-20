import { FileSystemAdapter, FileAttributes, DirectoryEntry } from './FileSystemAdapter';
import { Readable, Writable } from 'stream';
import { getLogger } from '../logging/Logger';

export interface FileHandle {
  id: Buffer;
  path: string;
  flags: number;
  stream?: Readable | Writable;
  position: number;
}

export class VirtualFileSystem {
  private readonly logger = getLogger();
  private readonly adapter: FileSystemAdapter;
  private readonly handles: Map<string, FileHandle>;
  private handleCounter: number;

  constructor(adapter: FileSystemAdapter) {
    this.adapter = adapter;
    this.handles = new Map();
    this.handleCounter = 0;
  }

  public async stat(path: string): Promise<FileAttributes | null> {
    this.logger.debug('VFS stat', { path });
    return this.adapter.stat(path);
  }

  public async readdir(path: string): Promise<DirectoryEntry[]> {
    this.logger.debug('VFS readdir', { path });
    return this.adapter.readdir(path);
  }

  public async open(path: string, flags: number): Promise<Buffer> {
    this.logger.debug('VFS open', { path, flags });

    const handleId = this.createHandleId();
    const handle: FileHandle = {
      id: handleId,
      path,
      flags,
      position: 0,
    };

    this.handles.set(handleId.toString('hex'), handle);

    return handleId;
  }

  public async read(handleId: Buffer, length: number, position: number): Promise<Buffer> {
    const handle = this.getHandle(handleId);

    this.logger.debug('VFS read', {
      path: handle.path,
      length,
      position,
    });

    // Create read stream if not already created
    if (!handle.stream) {
      handle.stream = await this.adapter.createReadStream(handle.path);
    }

    // For positioned reads, we need to use byte-range requests
    // This is a simplified implementation
    const start = position;
    const end = position + length - 1;

    // Create a new stream for this specific read
    const rangeStream = await this.adapter.createReadStream(handle.path, start, end);

    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];

      rangeStream.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });

      rangeStream.on('end', () => {
        const buffer = Buffer.concat(chunks);
        resolve(buffer.slice(0, length));
      });

      rangeStream.on('error', (error) => {
        reject(error);
      });
    });
  }

  public async write(handleId: Buffer, data: Buffer, position: number): Promise<number> {
    const handle = this.getHandle(handleId);

    this.logger.debug('VFS write', {
      path: handle.path,
      length: data.length,
      position,
    });

    // Create write stream if not already created
    if (!handle.stream) {
      handle.stream = await this.adapter.createWriteStream(handle.path);
    }

    const stream = handle.stream as Writable;

    return new Promise((resolve, reject) => {
      stream.write(data, (error) => {
        if (error) {
          reject(error);
        } else {
          handle.position = position + data.length;
          resolve(data.length);
        }
      });
    });
  }

  public async close(handleId: Buffer): Promise<void> {
    const handle = this.getHandle(handleId);

    this.logger.debug('VFS close', { path: handle.path });

    if (handle.stream) {
      if (handle.stream instanceof Writable) {
        await new Promise<void>((resolve, reject) => {
          (handle.stream as Writable).end((error?: Error) => {
            if (error) reject(error);
            else resolve();
          });
        });
      } else {
        handle.stream.destroy();
      }
    }

    this.handles.delete(handleId.toString('hex'));
  }

  public async unlink(path: string): Promise<void> {
    this.logger.debug('VFS unlink', { path });
    return this.adapter.unlink(path);
  }

  public async mkdir(path: string): Promise<void> {
    this.logger.debug('VFS mkdir', { path });
    return this.adapter.mkdir(path);
  }

  public async rmdir(path: string): Promise<void> {
    this.logger.debug('VFS rmdir', { path });
    return this.adapter.rmdir(path);
  }

  public async rename(oldPath: string, newPath: string): Promise<void> {
    this.logger.debug('VFS rename', { oldPath, newPath });
    return this.adapter.rename(oldPath, newPath);
  }

  public async exists(path: string): Promise<boolean> {
    return this.adapter.exists(path);
  }

  private createHandleId(): Buffer {
    const id = Buffer.alloc(4);
    id.writeUInt32BE(this.handleCounter++, 0);
    return id;
  }

  private getHandle(handleId: Buffer): FileHandle {
    const handle = this.handles.get(handleId.toString('hex'));
    if (!handle) {
      throw new Error('Invalid file handle');
    }
    return handle;
  }

  public closeAllHandles(): void {
    this.logger.info('Closing all file handles', { count: this.handles.size });

    for (const [, handle] of this.handles.entries()) {
      if (handle.stream) {
        handle.stream.destroy();
      }
    }

    this.handles.clear();
  }

  public getOpenHandleCount(): number {
    return this.handles.size;
  }
}
