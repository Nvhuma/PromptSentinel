import { Router } from 'express';
import { HealthController } from '../controllers/health.controller';

const router = Router();
const healthController = new HealthController();

// GET /api/health
router.get('/', healthController.checkHealth);

// GET /api/health/detailed
router.get('/detailed', healthController.checkDetailedHealth);

export default router;