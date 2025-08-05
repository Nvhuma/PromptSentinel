import { Router } from 'express';
import { UserController } from '../controllers/user.controller';
import { authenticate, authorize } from '../middleware/auth';
import { validators, checkValidation } from '../utils/validators';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();
const userController = new UserController();

// Public routes
router.post(
  '/register',
  [validators.emailBody, validators.passwordBody, checkValidation],
  asyncHandler(userController.register)
);

router.post(
  '/login',
  [validators.emailBody, validators.passwordBody, checkValidation],
  asyncHandler(userController.login)
);

// Protected routes
router.use(authenticate); // All routes below require authentication

router.get('/profile', asyncHandler(userController.getProfile));
router.put('/profile', asyncHandler(userController.updateProfile));

// Admin only routes
router.get(
  '/',
  authorize('admin'),
  validators.paginationQuery,
  checkValidation,
  asyncHandler(userController.getAllUsers)
);

router.get(
  '/:id',
  authorize('admin'),
  validators.idParam,
  checkValidation,
  asyncHandler(userController.getUserById)
);

export default router;