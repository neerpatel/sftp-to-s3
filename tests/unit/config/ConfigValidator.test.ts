import { validateUsersConfig } from '../../../src/config/ConfigValidator';

describe('ConfigValidator', () => {
  describe('validateUsersConfig', () => {
    it('should validate a valid password-only user config', () => {
      const config = {
        users: [
          {
            username: 'testuser',
            authMethod: 'password',
            password: '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
            s3: {
              bucket: 'test-bucket',
              prefix: 'user1',
              region: 'us-east-1',
            },
            permissions: {
              allowRead: true,
              allowWrite: true,
              allowDelete: false,
            },
          },
        ],
      };

      const result = validateUsersConfig(config);

      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
      expect(result.value).toBeDefined();
    });

    it('should validate a valid publickey-only user config', () => {
      const config = {
        users: [
          {
            username: 'keyuser',
            authMethod: 'publickey',
            publicKeys: [
              'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQC user@host',
            ],
            s3: {
              bucket: 'test-bucket',
              prefix: 'keyuser',
              region: 'us-west-2',
            },
            permissions: {
              allowRead: true,
              allowWrite: true,
              allowDelete: true,
            },
          },
        ],
      };

      const result = validateUsersConfig(config);

      expect(result.valid).toBe(true);
    });

    it('should validate a valid both auth method config', () => {
      const config = {
        users: [
          {
            username: 'bothuser',
            authMethod: 'both',
            password: '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
            publicKeys: [
              'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQC user@host',
            ],
            s3: {
              bucket: 'test-bucket',
              prefix: 'both',
              region: 'eu-west-1',
            },
            permissions: {
              allowRead: true,
              allowWrite: false,
              allowDelete: false,
            },
          },
        ],
      };

      const result = validateUsersConfig(config);

      expect(result.valid).toBe(true);
    });

    it('should reject password auth without password field', () => {
      const config = {
        users: [
          {
            username: 'baduser',
            authMethod: 'password',
            s3: {
              bucket: 'test-bucket',
              prefix: 'bad',
              region: 'us-east-1',
            },
          },
        ],
      };

      const result = validateUsersConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors!.length).toBeGreaterThan(0);
    });

    it('should reject invalid bcrypt hash format', () => {
      const config = {
        users: [
          {
            username: 'baduser',
            authMethod: 'password',
            password: 'plaintext-password',
            s3: {
              bucket: 'test-bucket',
              prefix: 'bad',
              region: 'us-east-1',
            },
          },
        ],
      };

      const result = validateUsersConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors!.some((e) => e.includes('bcrypt hash'))).toBe(true);
    });

    it('should reject publickey auth without publicKeys field', () => {
      const config = {
        users: [
          {
            username: 'badkey',
            authMethod: 'publickey',
            s3: {
              bucket: 'test-bucket',
              prefix: 'bad',
              region: 'us-east-1',
            },
          },
        ],
      };

      const result = validateUsersConfig(config);

      expect(result.valid).toBe(false);
    });

    it('should reject invalid S3 bucket names', () => {
      const config = {
        users: [
          {
            username: 'user1',
            authMethod: 'password',
            password: '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
            s3: {
              bucket: 'Invalid_Bucket_Name',
              prefix: 'user1',
              region: 'us-east-1',
            },
          },
        ],
      };

      const result = validateUsersConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors!.some((e) => e.includes('bucket'))).toBe(true);
    });

    it('should reject invalid AWS regions', () => {
      const config = {
        users: [
          {
            username: 'user1',
            authMethod: 'password',
            password: '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
            s3: {
              bucket: 'test-bucket',
              prefix: 'user1',
              region: 'invalid-region',
            },
          },
        ],
      };

      const result = validateUsersConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors!.some((e) => e.includes('region'))).toBe(true);
    });

    it('should reject duplicate usernames', () => {
      const config = {
        users: [
          {
            username: 'duplicate',
            authMethod: 'password',
            password: '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
            s3: {
              bucket: 'test-bucket',
              prefix: 'user1',
              region: 'us-east-1',
            },
          },
          {
            username: 'duplicate',
            authMethod: 'password',
            password: '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
            s3: {
              bucket: 'test-bucket',
              prefix: 'user2',
              region: 'us-east-1',
            },
          },
        ],
      };

      const result = validateUsersConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors!.some((e) => e.includes('Duplicate'))).toBe(true);
    });

    it('should reject invalid username format', () => {
      const config = {
        users: [
          {
            username: 'ab',
            authMethod: 'password',
            password: '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
            s3: {
              bucket: 'test-bucket',
              prefix: 'user1',
              region: 'us-east-1',
            },
          },
        ],
      };

      const result = validateUsersConfig(config);

      expect(result.valid).toBe(false);
      expect(result.errors!.some((e) => e.includes('3 characters'))).toBe(true);
    });
  });
});
