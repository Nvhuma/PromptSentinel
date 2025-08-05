import { Request, Response } from 'express';
import { HealthService } from '../services/health.service';
import logger from '../utils/logger';

export class HealthController {
  private healthService: HealthService;

  constructor() {
    this.healthService = new HealthService();
  }

  checkHealth = async (_req: Request, res: Response): Promise<void> => {
    try {
      const health = await this.healthService.getBasicHealth();
      res.status(200).json(health);
    } catch (error) {
      logger.error('Health check failed:', error);
      res.status(503).json({
        success: false,
        status: 'unhealthy',
        message: 'Service unavailable'
      });
    }
  };

  checkDetailedHealth = async (_req: Request, res: Response): Promise<void> => {
    try {
      const detailedHealth = await this.healthService.getDetailedHealth();
      res.status(200).json(detailedHealth);
    } catch (error) {
      logger.error('Detailed health check failed:', error);
      res.status(503).json({
        success: false,
        status: 'unhealthy',
        message: 'Service unavailable',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };
}