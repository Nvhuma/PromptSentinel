import { body, param, query, validationResult } from 'express-validator';
import { Request, Response, NextFunction } from 'express';

/**
 * Middleware to check validation errors
 */
export const checkValidation = (req: Request, res: Response, next: NextFunction): void => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    res.status(400).json({
      success: false,
      errors: errors.array()
    });
    return;
  }
  
  next();
};

/**
 * Common validation rules
 */
export const validators = {
  // Example validators
  idParam: param('id').isUUID().withMessage('Invalid ID format'),
  
  emailBody: body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Invalid email format'),
  
  passwordBody: body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long'),
  
  paginationQuery: [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .toInt()
      .withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .toInt()
      .withMessage('Limit must be between 1 and 100')
  ]
};