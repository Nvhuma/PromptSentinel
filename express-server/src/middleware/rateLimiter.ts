import { Request, Response, NextFunction } from 'express';
import { AppError } from './errorHandler';

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
}

// Simple in-memory rate limiter
const requestCounts = new Map<string, { count: number; resetTime: number }>();

/**
 * Rate limiting middleware
 * Limits requests per IP address
 */
export const rateLimiter = (options: RateLimitOptions) => {
  const { windowMs, max, message = 'Too many requests' } = options;

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const windowStart = now - windowMs;

    const requestData = requestCounts.get(key);

    if (!requestData || requestData.resetTime < now) {
      // New window
      requestCounts.set(key, {
        count: 1,
        resetTime: now + windowMs
      });
      next();
      return;
    }

    if (requestData.count >= max) {
      // Rate limit exceeded
      const retryAfter = Math.ceil((requestData.resetTime - now) / 1000);
      res.setHeader('Retry-After', retryAfter);
      next(new AppError(message, 429));
      return;
    }

    // Increment count
    requestData.count++;
    next();
  };
};

// Clean up old entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, data] of requestCounts.entries()) {
    if (data.resetTime < now) {
      requestCounts.delete(key);
    }
  }
}, 60000); // Clean up every minute