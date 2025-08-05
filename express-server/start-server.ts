#!/usr/bin/env node

import { createServer } from './src/app';
import logger from './src/utils/logger';

const PORT = process.env.PORT || 3001;

async function start() {
  try {
    const app = await createServer();
    
    app.listen(PORT, () => {
      logger.info(`Express server running on http://localhost:${PORT}`);
      console.log(`🚀 Server ready at http://localhost:${PORT}`);
      console.log(`📚 API Documentation:`);
      console.log(`   - Health check: GET /api/health`);
      console.log(`   - Auth endpoints: /api/auth/*`);
      console.log(`   - Company registration: POST /api/auth/register-company`);
    });
  } catch (error) {
    logger.error('Failed to start server', error);
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();