import { getLogger } from '../logging/Logger';
import { SFTPServer } from '../server/SFTPServer';
import { getS3ClientPool } from '../s3/S3Client';

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: Date;
  version: string;
  uptime: number;
  checks: {
    server: CheckResult;
    s3: CheckResult;
    memory: CheckResult;
  };
}

export interface CheckResult {
  status: 'pass' | 'warn' | 'fail';
  message?: string;
  value?: any;
}

export class HealthCheck {
  private readonly logger = getLogger();
  private readonly startTime: Date;
  private readonly version: string;

  constructor(version: string = '1.0.0') {
    this.startTime = new Date();
    this.version = version;
  }

  public async check(sftpServer?: SFTPServer): Promise<HealthStatus> {
    const checks = {
      server: await this.checkServer(sftpServer),
      s3: await this.checkS3(),
      memory: this.checkMemory(),
    };

    // Determine overall status
    const hasFailure = Object.values(checks).some((check) => check.status === 'fail');
    const hasWarning = Object.values(checks).some((check) => check.status === 'warn');

    let overallStatus: 'healthy' | 'degraded' | 'unhealthy';
    if (hasFailure) {
      overallStatus = 'unhealthy';
    } else if (hasWarning) {
      overallStatus = 'degraded';
    } else {
      overallStatus = 'healthy';
    }

    const health: HealthStatus = {
      status: overallStatus,
      timestamp: new Date(),
      version: this.version,
      uptime: Date.now() - this.startTime.getTime(),
      checks,
    };

    this.logger.debug('Health check completed', {
      status: overallStatus,
      checks,
    });

    return health;
  }

  private async checkServer(sftpServer?: SFTPServer): Promise<CheckResult> {
    if (!sftpServer) {
      return {
        status: 'warn',
        message: 'SFTP server not initialized',
      };
    }

    if (!sftpServer.isServerRunning()) {
      return {
        status: 'fail',
        message: 'SFTP server is not running',
      };
    }

    return {
      status: 'pass',
      message: 'SFTP server is running',
      value: {
        activeSessions: sftpServer.getActiveSessionCount(),
      },
    };
  }

  private async checkS3(): Promise<CheckResult> {
    try {
      const clientPool = getS3ClientPool();
      const clientCount = clientPool.getClientCount();

      return {
        status: 'pass',
        message: 'S3 client pool operational',
        value: {
          activeClients: clientCount,
        },
      };
    } catch (error) {
      return {
        status: 'fail',
        message: `S3 check failed: ${(error as Error).message}`,
      };
    }
  }

  private checkMemory(): CheckResult {
    const usage = process.memoryUsage();
    const heapUsedMB = Math.round(usage.heapUsed / 1024 / 1024);
    const heapTotalMB = Math.round(usage.heapTotal / 1024 / 1024);
    const rssMB = Math.round(usage.rss / 1024 / 1024);

    // Warn if heap usage is above 80%
    const heapUsagePercent = (usage.heapUsed / usage.heapTotal) * 100;

    if (heapUsagePercent > 90) {
      return {
        status: 'fail',
        message: `Memory usage critical: ${heapUsagePercent.toFixed(1)}%`,
        value: {
          heapUsedMB,
          heapTotalMB,
          rssMB,
          heapUsagePercent: heapUsagePercent.toFixed(1),
        },
      };
    } else if (heapUsagePercent > 80) {
      return {
        status: 'warn',
        message: `Memory usage high: ${heapUsagePercent.toFixed(1)}%`,
        value: {
          heapUsedMB,
          heapTotalMB,
          rssMB,
          heapUsagePercent: heapUsagePercent.toFixed(1),
        },
      };
    }

    return {
      status: 'pass',
      message: 'Memory usage normal',
      value: {
        heapUsedMB,
        heapTotalMB,
        rssMB,
        heapUsagePercent: heapUsagePercent.toFixed(1),
      },
    };
  }

  public getUptime(): number {
    return Date.now() - this.startTime.getTime();
  }
}
