import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { notFoundHandler } from './middleware/notFoundHandler';
import healthRoutes from './routes/health.routes';
import authRoutes from './routes/auth.routes';
import logger from './utils/logger';

export async function createServer(): Promise<Application> {
  const app = express();

  // Security middleware
  app.use(helmet());

  // CORS configuration
  app.use(cors({
    origin: process.env.CORS_ORIGIN?.split(',') || '*',
    credentials: true,
    optionsSuccessStatus: 200
  }));

  // Body parsing middleware
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Request logging
  app.use(requestLogger);

  // API routes
  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  
  // Import and use user routes when available
  // Note: Uncomment when implementing user routes
  // import userRoutes from './routes/user.routes';
  // app.use('/api/users', userRoutes);

  // 404 handler (must be before error handler)
  app.use(notFoundHandler);

  // Error handling middleware (must be last)
  app.use(errorHandler);

  logger.info('Express app configured successfully');

  return app;
}