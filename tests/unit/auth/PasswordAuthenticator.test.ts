import { PasswordAuthenticator } from '../../../src/auth/PasswordAuthenticator';
import { UserConfig } from '../../../src/config/types';
import * as bcrypt from 'bcrypt';

describe('PasswordAuthenticator', () => {
  let authenticator: PasswordAuthenticator;
  let testUser: UserConfig;

  beforeEach(async () => {
    authenticator = new PasswordAuthenticator();

    // Create a test user with hashed password
    const hashedPassword = await bcrypt.hash('testpassword123', 10);

    testUser = {
      username: 'testuser',
      authMethod: 'password',
      password: hashedPassword,
      s3: {
        bucket: 'test-bucket',
        prefix: 'test',
        region: 'us-east-1',
      },
      permissions: {
        allowRead: true,
        allowWrite: true,
        allowDelete: false,
      },
    };
  });

  it('should authenticate with correct password', async () => {
    const result = await authenticator.authenticate(testUser, 'testpassword123');
    expect(result).toBe(true);
  });

  it('should reject incorrect password', async () => {
    const result = await authenticator.authenticate(testUser, 'wrongpassword');
    expect(result).toBe(false);
  });

  it('should track failed attempts', async () => {
    await authenticator.authenticate(testUser, 'wrong1');
    await authenticator.authenticate(testUser, 'wrong2');

    const failedCount = authenticator.getFailedAttemptCount('testuser');
    expect(failedCount).toBe(2);
  });

  it('should clear failed attempts on successful auth', async () => {
    await authenticator.authenticate(testUser, 'wrong1');
    await authenticator.authenticate(testUser, 'wrong2');
    await authenticator.authenticate(testUser, 'testpassword123');

    const failedCount = authenticator.getFailedAttemptCount('testuser');
    expect(failedCount).toBe(0);
  });

  it('should lockout after too many failed attempts', async () => {
    // Attempt 5 failed logins
    for (let i = 0; i < 5; i++) {
      await authenticator.authenticate(testUser, 'wrongpassword');
    }

    // 6th attempt should throw lockout error
    await expect(
      authenticator.authenticate(testUser, 'testpassword123')
    ).rejects.toThrow('Too many failed attempts');
  });

  it('should throw error if user has no password configured', async () => {
    const userWithoutPassword: UserConfig = {
      ...testUser,
      password: undefined,
    };

    await expect(
      authenticator.authenticate(userWithoutPassword, 'anypassword')
    ).rejects.toThrow('Authentication configuration error');
  });
});
