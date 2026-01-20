import { PathMapper } from '../../../src/filesystem/PathMapper';

describe('PathMapper', () => {
  describe('with prefix', () => {
    let mapper: PathMapper;

    beforeEach(() => {
      mapper = new PathMapper('user1/data');
    });

    it('should convert SFTP path to S3 key with prefix', () => {
      const s3Key = mapper.toS3Key('/file.txt');
      expect(s3Key).toBe('user1/data/file.txt');
    });

    it('should convert nested SFTP path to S3 key', () => {
      const s3Key = mapper.toS3Key('/folder/subfolder/file.txt');
      expect(s3Key).toBe('user1/data/folder/subfolder/file.txt');
    });

    it('should convert S3 key back to SFTP path', () => {
      const sftpPath = mapper.toSFTPPath('user1/data/file.txt');
      expect(sftpPath).toBe('/file.txt');
    });

    it('should handle root path', () => {
      const s3Key = mapper.toS3Key('/');
      expect(s3Key).toBe('user1/data');
    });

    it('should normalize paths with ..', () => {
      const s3Key = mapper.toS3Key('/folder/../file.txt');
      expect(s3Key).toBe('user1/data/file.txt');
    });

    it('should prevent directory traversal above root', () => {
      const s3Key = mapper.toS3Key('/../../../etc/passwd');
      expect(s3Key).toBe('user1/data/etc/passwd');
    });

    it('should handle paths with .', () => {
      const s3Key = mapper.toS3Key('/folder/./file.txt');
      expect(s3Key).toBe('user1/data/folder/file.txt');
    });
  });

  describe('without prefix', () => {
    let mapper: PathMapper;

    beforeEach(() => {
      mapper = new PathMapper('');
    });

    it('should convert SFTP path to S3 key without prefix', () => {
      const s3Key = mapper.toS3Key('/file.txt');
      expect(s3Key).toBe('file.txt');
    });

    it('should handle root path without prefix', () => {
      const s3Key = mapper.toS3Key('/');
      expect(s3Key).toBe('');
    });
  });

  describe('path utilities', () => {
    let mapper: PathMapper;

    beforeEach(() => {
      mapper = new PathMapper('user1');
    });

    it('should get parent path', () => {
      const parent = mapper.getParentPath('/folder/file.txt');
      expect(parent).toBe('/folder');
    });

    it('should get root as parent of top-level file', () => {
      const parent = mapper.getParentPath('/file.txt');
      expect(parent).toBe('/');
    });

    it('should get basename', () => {
      const basename = mapper.getBasename('/folder/file.txt');
      expect(basename).toBe('file.txt');
    });

    it('should join paths', () => {
      const joined = mapper.join('/folder', 'subfolder', 'file.txt');
      expect(joined).toBe('/folder/subfolder/file.txt');
    });

    it('should identify root path', () => {
      expect(mapper.isRoot('/')).toBe(true);
      expect(mapper.isRoot('/folder')).toBe(false);
    });
  });

  describe('security', () => {
    let mapper: PathMapper;

    beforeEach(() => {
      mapper = new PathMapper('user1');
    });

    it('should reject paths with null bytes', () => {
      expect(() => {
        mapper.toS3Key('/file\0.txt');
      }).toThrow('null bytes');
    });

    it('should normalize multiple slashes', () => {
      const s3Key = mapper.toS3Key('///folder///file.txt');
      expect(s3Key).toBe('user1/folder/file.txt');
    });
  });
});
