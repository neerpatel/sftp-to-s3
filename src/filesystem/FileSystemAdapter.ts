import { Readable, Writable } from 'stream';

export interface FileAttributes {
  mode: number;
  size: number;
  uid: number;
  gid: number;
  atime: number; // Access time (Unix timestamp in seconds)
  mtime: number; // Modification time (Unix timestamp in seconds)
}

export interface DirectoryEntry {
  filename: string;
  longname: string;
  attrs: FileAttributes;
}

export interface FileSystemAdapter {
  /**
   * Read file attributes
   */
  stat(path: string): Promise<FileAttributes | null>;

  /**
   * Read directory contents
   */
  readdir(path: string): Promise<DirectoryEntry[]>;

  /**
   * Create a readable stream for file download
   */
  createReadStream(path: string, start?: number, end?: number): Promise<Readable>;

  /**
   * Create a writable stream for file upload
   */
  createWriteStream(path: string): Promise<Writable>;

  /**
   * Delete a file
   */
  unlink(path: string): Promise<void>;

  /**
   * Create a directory
   */
  mkdir(path: string): Promise<void>;

  /**
   * Remove a directory
   */
  rmdir(path: string): Promise<void>;

  /**
   * Rename/move a file or directory
   */
  rename(oldPath: string, newPath: string): Promise<void>;

  /**
   * Check if path exists
   */
  exists(path: string): Promise<boolean>;
}
