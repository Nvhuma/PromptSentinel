import os from 'os';
import { DatabaseService } from './database.service';

interface HealthStatus {
  success: boolean;
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  environment: string;
}

interface DetailedHealthStatus extends HealthStatus {
  services: {
    database: {
      connected: boolean;
      latency?: number;
      error?: string;
    };
  };
  system: {
    memory: {
      total: number;
      free: number;
      used: number;
      percentage: number;
    };
    cpu: {
      cores: number;
      loadAverage: number[];
    };
  };
}

export class HealthService {
  private databaseService: DatabaseService;

  constructor() {
    this.databaseService = new DatabaseService();
  }

  async getBasicHealth(): Promise<HealthStatus> {
    return {
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development'
    };
  }

  async getDetailedHealth(): Promise<DetailedHealthStatus> {
    const basicHealth = await this.getBasicHealth();
    
    // Check database connection
    const dbHealth = await this.checkDatabaseHealth();
    
    // Get system metrics
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedMemory = totalMemory - freeMemory;
    const memoryPercentage = (usedMemory / totalMemory) * 100;

    return {
      ...basicHealth,
      services: {
        database: dbHealth
      },
      system: {
        memory: {
          total: totalMemory,
          free: freeMemory,
          used: usedMemory,
          percentage: Math.round(memoryPercentage)
        },
        cpu: {
          cores: os.cpus().length,
          loadAverage: os.loadavg()
        }
      }
    };
  }

  private async checkDatabaseHealth(): Promise<DetailedHealthStatus['services']['database']> {
    try {
      const start = Date.now();
      const isConnected = await this.databaseService.checkConnection();
      const latency = Date.now() - start;

      return {
        connected: isConnected,
        latency
      };
    } catch (error) {
      return {
        connected: false,
        error: error instanceof Error ? error.message : 'Unknown database error'
      };
    }
  }
}