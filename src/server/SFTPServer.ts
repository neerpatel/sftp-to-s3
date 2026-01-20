import * as fs from 'fs';
import * as crypto from 'crypto';
import { Server as SSH2Server, Connection } from 'ssh2';
import { AuthenticationManager } from '../auth/AuthenticationManager';
import { SFTPSession } from './SFTPSession';
import { getLogger } from '../logging/Logger';
import { ServerConfig } from '../config/types';

export class SFTPServer {
  private server: SSH2Server;
  private readonly logger = getLogger();
  private readonly authManager: AuthenticationManager;
  private readonly config: ServerConfig;
  private readonly sessions: Map<string, SFTPSession>;
  private isRunning: boolean;

  constructor(authManager: AuthenticationManager, config: ServerConfig) {
    this.authManager = authManager;
    this.config = config;
    this.sessions = new Map();
    this.isRunning = false;

    this.server = new SSH2Server(
      {
        hostKeys: [this.loadOrGenerateHostKey()],
      },
      this.handleConnection.bind(this)
    );

    this.setupErrorHandlers();
  }

  private loadOrGenerateHostKey(): Buffer {
    try {
      if (fs.existsSync(this.config.hostKeyPath)) {
        this.logger.info('Loading host key', { path: this.config.hostKeyPath });
        return fs.readFileSync(this.config.hostKeyPath);
      } else {
        this.logger.warn('Host key not found, generating temporary key');
        // Generate temporary RSA key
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
        return Buffer.from(privateKey);
      }
    } catch (error) {
      this.logger.error('Error loading host key', error as Error);
      throw error;
    }
  }

  private handleConnection(client: Connection): void {
    const clientId = crypto.randomUUID();

    this.logger.info('New connection', {
      clientId,
      remoteAddress: (client as any)._sock?.remoteAddress,
    });

    let authenticatedUser: string | undefined;
    let session: SFTPSession | undefined;

    client.on('authentication', async (ctx) => {
      this.logger.debug('Authentication attempt', {
        clientId,
        username: ctx.username,
        method: ctx.method,
      });

      try {
        if (ctx.method === 'password') {
          const user = await this.authManager.authenticate({
            username: ctx.username,
            method: 'password',
            password: ctx.password,
          });

          authenticatedUser = user.username;
          ctx.accept();
        } else if (ctx.method === 'publickey') {
          const user = await this.authManager.authenticate({
            username: ctx.username,
            method: 'publickey',
            publicKey: ctx.key.data,
            algorithm: ctx.key.algo,
          });

          authenticatedUser = user.username;
          ctx.accept();
        } else {
          this.logger.warn('Unsupported authentication method', {
            clientId,
            username: ctx.username,
            method: ctx.method,
          });
          ctx.reject();
        }
      } catch (error) {
        this.logger.warn('Authentication failed', {
          clientId,
          username: ctx.username,
          method: ctx.method,
          error: (error as Error).message,
        });
        ctx.reject();
      }
    });

    client.on('ready', () => {
      if (!authenticatedUser) {
        this.logger.error('Client ready but not authenticated', undefined, { clientId });
        client.end();
        return;
      }

      this.logger.info('Client authenticated', {
        clientId,
        username: authenticatedUser,
      });

      client.on('session', (accept) => {
        const sessionChannel = accept();

        sessionChannel.on('sftp', (accept) => {
          this.logger.info('SFTP session started', {
            clientId,
            username: authenticatedUser,
          });

          try {
            const sftpStream = accept() as any;
            const user = this.authManager
              .getUserConfigManager()
              .getUser(authenticatedUser!);

            if (!user) {
              this.logger.error('User not found after authentication', undefined, {
                username: authenticatedUser,
              });
              client.end();
              return;
            }

            session = new SFTPSession(sftpStream, user, clientId);
            this.sessions.set(clientId, session);

            sftpStream.on('end', () => {
              this.logger.info('SFTP session ended', {
                clientId,
                username: authenticatedUser,
              });
              if (session) {
                session.cleanup();
                this.sessions.delete(clientId);
              }
            });
          } catch (error) {
            this.logger.error('Error starting SFTP session', error as Error, {
              clientId,
              username: authenticatedUser,
            });
            client.end();
          }
        });
      });
    });

    client.on('end', () => {
      this.logger.info('Client disconnected', {
        clientId,
        username: authenticatedUser,
      });
      if (session) {
        session.cleanup();
        this.sessions.delete(clientId);
      }
    });

    client.on('error', (error) => {
      this.logger.error('Client error', error, {
        clientId,
        username: authenticatedUser,
      });
    });

    client.on('close', () => {
      this.logger.debug('Client connection closed', {
        clientId,
        username: authenticatedUser,
      });
    });
  }

  private setupErrorHandlers(): void {
    this.server.on('error', (error: Error) => {
      this.logger.error('SFTP server error', error);
    });
  }

  public async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server.listen(this.config.port, '0.0.0.0', () => {
        this.isRunning = true;
        this.logger.info('SFTP server listening', {
          port: this.config.port,
          maxConnections: this.config.maxConnections,
        });
        resolve();
      });

      this.server.once('error', (error: Error) => {
        this.logger.error('Failed to start SFTP server', error);
        reject(error);
      });
    });
  }

  public async stop(): Promise<void> {
    this.logger.info('Stopping SFTP server', {
      activeSessions: this.sessions.size,
    });

    // Close all active sessions
    for (const [clientId, session] of this.sessions.entries()) {
      this.logger.debug('Closing session', { clientId });
      session.cleanup();
    }
    this.sessions.clear();

    return new Promise((resolve) => {
      this.server.close(() => {
        this.isRunning = false;
        this.logger.info('SFTP server stopped');
        resolve();
      });
    });
  }

  public getActiveSessionCount(): number {
    return this.sessions.size;
  }

  public isServerRunning(): boolean {
    return this.isRunning;
  }
}
