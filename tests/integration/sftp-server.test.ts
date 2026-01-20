import { SFTPServer } from '../../src/server/SFTPServer';
import { AuthenticationManager } from '../../src/auth/AuthenticationManager';
import { UserConfigManager } from '../../src/auth/UserConfig';
import { UsersConfig, ServerConfig } from '../../src/config/types';
import { Client } from 'ssh2';
import * as bcrypt from 'bcrypt';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

describe('SFTP Server Integration Tests', () => {
  let server: SFTPServer;
  let authManager: AuthenticationManager;
  const testPort = 2223;
  const testHostKeyPath = path.join(__dirname, '../fixtures/test_host_key');

  beforeAll(async () => {
    // Generate test host key if it doesn't exist
    if (!fs.existsSync(testHostKeyPath)) {
      const keyDir = path.dirname(testHostKeyPath);
      if (!fs.existsSync(keyDir)) {
        fs.mkdirSync(keyDir, { recursive: true });
      }

      const { privateKey } = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        privateKeyEncoding: {
          type: 'pkcs1',
          format: 'pem',
        },
        publicKeyEncoding: {
          type: 'pkcs1',
          format: 'pem',
        },
      });

      fs.writeFileSync(testHostKeyPath, privateKey);
    }

    // Create test users config
    const hashedPassword = await bcrypt.hash('testpass123', 10);

    const usersConfig: UsersConfig = {
      users: [
        {
          username: 'testuser',
          authMethod: 'password',
          password: hashedPassword,
          s3: {
            bucket: 'test-bucket',
            prefix: 'testuser',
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

    const userConfigManager = new UserConfigManager(usersConfig);
    authManager = new AuthenticationManager(userConfigManager);

    const serverConfig: ServerConfig = {
      port: testPort,
      hostKeyPath: testHostKeyPath,
      maxConnections: 10,
      connectionTimeout: 10000,
    };

    server = new SFTPServer(authManager, serverConfig);
    await server.start();
  });

  afterAll(async () => {
    await server.stop();

    // Clean up test host key
    if (fs.existsSync(testHostKeyPath)) {
      fs.unlinkSync(testHostKeyPath);
    }
  });

  it('should accept password authentication', (done) => {
    const client = new Client();

    client.on('ready', () => {
      client.sftp((err, sftp) => {
        expect(err).toBeFalsy();
        expect(sftp).toBeDefined();
        client.end();
        done();
      });
    });

    client.on('error', (err) => {
      done(err);
    });

    client.connect({
      host: 'localhost',
      port: testPort,
      username: 'testuser',
      password: 'testpass123',
    });
  }, 10000);

  it('should reject wrong password', (done) => {
    const client = new Client();

    client.on('ready', () => {
      done(new Error('Should not authenticate with wrong password'));
    });

    client.on('error', (err: Error) => {
      expect(err.message).toContain('authentication');
      done();
    });

    client.connect({
      host: 'localhost',
      port: testPort,
      username: 'testuser',
      password: 'wrongpassword',
      readyTimeout: 5000,
    });
  }, 10000);

  it('should reject unknown user', (done) => {
    const client = new Client();

    client.on('ready', () => {
      done(new Error('Should not authenticate unknown user'));
    });

    client.on('error', (err: Error) => {
      expect(err.message).toContain('authentication');
      done();
    });

    client.connect({
      host: 'localhost',
      port: testPort,
      username: 'unknownuser',
      password: 'anypassword',
      readyTimeout: 5000,
    });
  }, 10000);

  it('should handle SFTP realpath command', (done) => {
    const client = new Client();

    client.on('ready', () => {
      client.sftp((err, sftp) => {
        if (err) {
          done(err);
          return;
        }

        sftp.realpath('.', (err, path) => {
          expect(err).toBeFalsy();
          expect(path).toBe('/');
          client.end();
          done();
        });
      });
    });

    client.on('error', (err) => {
      done(err);
    });

    client.connect({
      host: 'localhost',
      port: testPort,
      username: 'testuser',
      password: 'testpass123',
    });
  }, 10000);
});
