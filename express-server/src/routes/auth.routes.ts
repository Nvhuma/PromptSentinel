import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { validators, checkValidation } from '../utils/validators';
import { asyncHandler } from '../utils/asyncHandler';
import { body } from 'express-validator';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();
const authController = new AuthController();

// Rate limiting for auth endpoints
const authRateLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per window
  message: 'Too many authentication attempts, please try again later'
});

// Public routes
router.post(
  '/register',
  authRateLimiter,
  [
    validators.emailBody,
    validators.passwordBody,
    body('username')
      .isLength({ min: 3, max: 30 })
      .withMessage('Username must be between 3 and 30 characters')
      .matches(/^[a-zA-Z0-9_-]+$/)
      .withMessage('Username can only contain letters, numbers, hyphens, and underscores'),
    checkValidation
  ],
  asyncHandler(authController.register)
);

router.post(
  '/login',
  authRateLimiter,
  [
    validators.emailBody,
    validators.passwordBody,
    checkValidation
  ],
  asyncHandler(authController.login)
);

router.post(
  '/refresh',
  [
    body('refreshToken')
      .isString()
      .notEmpty()
      .withMessage('Refresh token is required'),
    checkValidation
  ],
  asyncHandler(authController.refreshToken)
);

// Protected routes
router.use(authenticate);

router.post('/logout', asyncHandler(authController.logout));
router.get('/me', asyncHandler(authController.getCurrentUser));

export default router;