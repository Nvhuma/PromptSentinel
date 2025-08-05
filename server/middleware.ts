import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import validator from "validator";

// Input validation schemas
export const validateEmailSchema = z.string().email().max(255);
export const validateNameSchema = z.string().min(1).max(100).regex(/^[a-zA-Z\s'-]+$/);
export const validateIdSchema = z.string().uuid();
export const validatePasswordSchema = z.string().min(8).max(128);

// Security middleware
export const securityMiddleware = helmet({
  contentSecurityPolicy: process.env.NODE_ENV === 'development' 
    ? false // Disable CSP in development for Vite
    : {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
  crossOriginEmbedderPolicy: false,
});

// Rate limiting middleware
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs for auth endpoints
  message: {
    error: "Too many authentication attempts. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes  
  max: 100, // Limit each IP to 100 requests per windowMs for API endpoints
  message: {
    error: "Too many requests. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Input sanitization middleware
export const sanitizeInput = (req: Request, res: Response, next: NextFunction) => {
  try {
    // Sanitize all string inputs
    const sanitizeObject = (obj: any): any => {
      if (typeof obj === 'string') {
        // Remove potential XSS attacks
        return validator.escape(obj.trim());
      } else if (Array.isArray(obj)) {
        return obj.map(sanitizeObject);
      } else if (obj && typeof obj === 'object') {
        const sanitized: any = {};
        for (const [key, value] of Object.entries(obj)) {
          sanitized[key] = sanitizeObject(value);
        }
        return sanitized;
      }
      return obj;
    };

    if (req.body) {
      req.body = sanitizeObject(req.body);
    }
    
    if (req.query) {
      req.query = sanitizeObject(req.query);
    }

    if (req.params) {
      req.params = sanitizeObject(req.params);
    }

    next();
  } catch (error) {
    console.error("Input sanitization error:", error);
    res.status(400).json({ message: "Invalid input data" });
  }
};

// CSRF protection for state-changing operations
export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
  // Skip CSRF for GET, HEAD, OPTIONS requests
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  const csrfToken = req.headers['x-csrf-token'] as string;
  const sessionToken = req.session?.csrfToken;

  if (!csrfToken || !sessionToken || csrfToken !== sessionToken) {
    return res.status(403).json({ message: "CSRF token mismatch" });
  }

  next();
};

// Generate CSRF token for session
export const generateCSRFToken = (req: Request, res: Response, next: NextFunction) => {
  if (req.session && !req.session.csrfToken) {
    req.session.csrfToken = require('crypto').randomBytes(32).toString('hex');
  }
  next();
};

// Authorization middleware
export const requireRole = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    if (!roles.includes(req.user!.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

    next();
  };
};

// Organization access validation
export const validateOrganizationAccess = (paramName: string = 'orgId') => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const requestedOrgId = req.params[paramName];
    const userOrgId = req.user!.organizationId;

    // Super admins can access any organization
    if (req.user!.role === 'super_admin') {
      return next();
    }

    // Regular users can only access their own organization
    if (requestedOrgId !== userOrgId) {
      return res.status(403).json({ message: "Access denied to this organization" });
    }

    next();
  };
};

// Input validation wrapper
export const validateInput = (schema: z.ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = schema.parse(req.body);
      req.body = validated;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: error.errors.map(e => ({
            field: e.path.join('.'),
            message: e.message
          }))
        });
      }
      res.status(400).json({ message: "Invalid input data" });
    }
  };
};

// SQL injection prevention helper
export const preventSQLInjection = (input: string): boolean => {
  // Check for common SQL injection patterns
  const sqlInjectionPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|SCRIPT)\b)/i,
    /(--|\/\*|\*\/|;|'|"|`)/,
    /(\b(OR|AND)\s+\d+\s*=\s*\d+)/i,
    /(\bUNION\s+SELECT)/i,
    /(\bOR\s+1\s*=\s*1)/i,
  ];

  return sqlInjectionPatterns.some(pattern => pattern.test(input));
};

// Content validation middleware
export const validateContent = (req: Request, res: Response, next: NextFunction) => {
  try {
    // Check for SQL injection in all string inputs
    const checkForSQLInjection = (obj: any): boolean => {
      if (typeof obj === 'string') {
        return preventSQLInjection(obj);
      } else if (Array.isArray(obj)) {
        return obj.some(checkForSQLInjection);
      } else if (obj && typeof obj === 'object') {
        return Object.values(obj).some(checkForSQLInjection);
      }
      return false;
    };

    if (req.body && checkForSQLInjection(req.body)) {
      return res.status(400).json({ message: "Invalid input detected" });
    }

    if (req.query && checkForSQLInjection(req.query)) {
      return res.status(400).json({ message: "Invalid query parameters" });
    }

    next();
  } catch (error) {
    console.error("Content validation error:", error);
    res.status(400).json({ message: "Content validation failed" });
  }
};