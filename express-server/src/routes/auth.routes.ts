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

// Company registration validators
const companyRegistrationValidators = [
  body('company.name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Company name must be between 2 and 100 characters'),
  body('company.domain')
    .trim()
    .matches(/^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}$/)
    .withMessage('Invalid domain format'),
  body('company.industry')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Industry must be specified'),
  body('company.size')
    .isIn(['small', 'medium', 'large', 'enterprise'])
    .withMessage('Company size must be small, medium, large, or enterprise'),
  body('admin.firstName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name is required'),
  body('admin.lastName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name is required'),
  body('admin.email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Invalid email format'),
  body('admin.password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long'),
  checkValidation
];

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

// Company registration endpoint (public)
router.post(
  '/register-company',
  authRateLimiter,
  companyRegistrationValidators,
  asyncHandler(authController.registerCompany)
);

// Domain verification endpoint (public)
router.post(
  '/verify-domain',
  [
    body('token')
      .isString()
      .notEmpty()
      .withMessage('Verification token is required'),
    checkValidation
  ],
  asyncHandler(authController.verifyDomain)
);

// Protected routes
router.use(authenticate);

router.post('/logout', asyncHandler(authController.logout));
router.get('/me', asyncHandler(authController.getCurrentUser));

export default router;