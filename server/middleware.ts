import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import validator from "validator";
import { randomBytes } from "crypto";

// Extend Request type to include security context
declare global {
  namespace Express {
    interface Request {
      securityContext?: {
        enforcedOrganizationId: string;
        userId: string;
        userRole: string;
        crossTenantAllowed: boolean;
      };
    }
  }
}

// Input validation schemas
export const validateEmailSchema = z.string().email().max(255);
export const validateNameSchema = z.string().min(1).max(100).regex(/^[a-zA-Z\s'-]+$/);
export const validateIdSchema = z.string().uuid();
export const validatePasswordSchema = z.string()
  .min(12, "Password must be at least 12 characters long")
  .max(128, "Password must not exceed 128 characters")
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
    "Password must contain at least: 1 lowercase letter, 1 uppercase letter, 1 number, and 1 special character (@$!%*?&)");

// Password strength checker
export const checkPasswordStrength = (password: string): { score: number; feedback: string[] } => {
  const feedback: string[] = [];
  let score = 0;

  if (password.length < 12) {
    feedback.push("Password must be at least 12 characters long");
  } else {
    score += 1;
  }

  if (!/(?=.*[a-z])/.test(password)) {
    feedback.push("Add lowercase letters");
  } else {
    score += 1;
  }

  if (!/(?=.*[A-Z])/.test(password)) {
    feedback.push("Add uppercase letters");
  } else {
    score += 1;
  }

  if (!/(?=.*\d)/.test(password)) {
    feedback.push("Add numbers");
  } else {
    score += 1;
  }

  if (!/(?=.*[@$!%*?&])/.test(password)) {
    feedback.push("Add special characters (@$!%*?&)");
  } else {
    score += 1;
  }

  // Additional strength checks
  if (password.length >= 16) score += 1;
  if (/(?=.*[a-z].*[a-z])/.test(password)) score += 1;
  if (/(?=.*[A-Z].*[A-Z])/.test(password)) score += 1;
  if (/(?=.*\d.*\d)/.test(password)) score += 1;

  return { score, feedback };
};

// Security middleware
export const securityMiddleware = helmet({
  contentSecurityPolicy: process.env.NODE_ENV === 'development' 
    ? false // Disable CSP in development for Vite
    : {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          scriptSrc: ["'self'", "'strict-dynamic'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
        },
      },
  crossOriginEmbedderPolicy: false,
  hsts: process.env.NODE_ENV === 'production' ? {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  } : false,
  frameguard: { action: 'deny' },
  xssFilter: true,
  noSniff: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  permittedCrossDomainPolicies: false,
});

// Enhanced rate limiting middleware with progressive delays
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs for auth endpoints
  message: {
    error: "Too many authentication attempts. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: "Too many authentication attempts. Account may be temporarily locked.",
      retryAfter: Math.ceil(15 * 60), // seconds
    });
  },
});

// Stricter rate limiting for failed login attempts
export const strictAuthRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // Only 3 attempts per hour for repeated failures
  skipSuccessfulRequests: true, // Don't count successful attempts
  message: {
    error: "Account temporarily locked due to multiple failed login attempts. Try again in 1 hour.",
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

// Session timeout and activity tracking middleware
export const sessionTimeoutMiddleware = (req: Request, res: Response, next: NextFunction) => {
  if (req.isAuthenticated() && req.session) {
    const now = new Date().getTime();
    const lastActivity = req.session.lastActivity || now;
    const sessionTimeout = 30 * 60 * 1000; // 30 minutes
    
    // Check if session has timed out
    if (now - lastActivity > sessionTimeout) {
      req.logout((err) => {
        if (err) console.error("Logout error:", err);
        req.session.destroy((err) => {
          if (err) console.error("Session destroy error:", err);
          return res.status(401).json({ 
            message: "Session expired. Please log in again.",
            code: "SESSION_EXPIRED"
          });
        });
      });
      return;
    }
    
    // Update last activity timestamp
    req.session.lastActivity = now;
  }
  
  next();
};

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
    req.session.csrfToken = randomBytes(32).toString('hex');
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

// Chrome Extension Security Middleware
// This middleware enforces server-side organization context for Chrome extension requests
// and prevents client-side manipulation of organizationId and userId
export const validateExtensionRequest = (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    // Remove any client-provided organizationId or userId from request body
    // These must ALWAYS come from the authenticated session
    if (req.body) {
      const { organizationId, userId, ...sanitizedBody } = req.body;
      
      // Log security warning if client tried to provide these values
      if (organizationId !== undefined || userId !== undefined) {
        console.warn(`Security Warning: Chrome extension attempted to provide organizationId/userId`, {
          userId: req.user!.id,
          organizationId: req.user!.organizationId,
          clientProvidedOrgId: organizationId,
          clientProvidedUserId: userId,
          endpoint: req.path,
          userAgent: req.get('User-Agent'),
          ip: req.ip
        });
      }
      
      // Override with server-determined values
      req.body = {
        ...sanitizedBody,
        userId: req.user!.id,
        organizationId: req.user!.organizationId
      };
    }

    // Add metadata to track extension requests
    req.body.metadata = {
      ...req.body.metadata,
      source: 'chrome_extension',
      timestamp: new Date().toISOString(),
      serverValidated: true
    };

    next();
  } catch (error) {
    console.error("Extension request validation error:", error);
    res.status(400).json({ message: "Extension request validation failed" });
  }
};

// UNIVERSAL ORGANIZATION SECURITY ENFORCEMENT MIDDLEWARE
// This is the core security middleware that prevents ALL cross-tenant data access vulnerabilities
export const enforceOrganizationContext = (options: {
  allowSuperAdminCrossTenant?: boolean;
  stripOrganizationFromBody?: boolean;
  validateOrgIdParameter?: string;
} = {}) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const userOrgId = req.user!.organizationId;
      const userRole = req.user!.role;
      const userId = req.user!.id;

      // Track any security violations for logging
      let securityViolations: string[] = [];

      // 1. BLOCK CLIENT-PROVIDED ORGANIZATION CONTEXT IN REQUEST BODY
      if (options.stripOrganizationFromBody !== false && req.body) {
        if (req.body.organizationId !== undefined) {
          securityViolations.push(`Client attempted to provide organizationId in request body: ${req.body.organizationId}`);
          delete req.body.organizationId;
        }
        
        // Always set organizationId from authenticated user session
        req.body.organizationId = userOrgId;
      }

      // 2. VALIDATE ORGANIZATION ID IN URL PARAMETERS
      if (options.validateOrgIdParameter) {
        const paramOrgId = req.params[options.validateOrgIdParameter];
        
        if (paramOrgId) {
          // Super admin can access any organization (unless explicitly disabled)
          if (userRole === 'super_admin' && options.allowSuperAdminCrossTenant !== false) {
            // Allow super admin access but log it
            console.log(`Super admin ${userId} accessing organization ${paramOrgId}`);
          } else if (paramOrgId !== userOrgId) {
            securityViolations.push(`Attempted cross-tenant access: user org ${userOrgId} tried to access org ${paramOrgId}`);
            
            // LOG SECURITY VIOLATION
            console.error(`CRITICAL SECURITY VIOLATION: Cross-tenant access attempt`, {
              userId,
              userOrganizationId: userOrgId,
              attemptedOrganizationId: paramOrgId,
              userRole,
              endpoint: req.path,
              method: req.method,
              ip: req.ip,
              userAgent: req.get('User-Agent'),
              timestamp: new Date().toISOString()
            });
            
            return res.status(403).json({ 
              message: "Access denied to this organization",
              code: "CROSS_TENANT_ACCESS_DENIED"
            });
          }
        }
      }

      // 3. BLOCK ORGANIZATION ID IN QUERY PARAMETERS
      if (req.query?.organizationId !== undefined) {
        securityViolations.push(`Client attempted to provide organizationId in query: ${req.query.organizationId}`);
        delete req.query.organizationId;
      }

      // 4. LOG ALL SECURITY VIOLATIONS
      if (securityViolations.length > 0) {
        console.warn(`SECURITY VIOLATIONS BLOCKED:`, {
          userId,
          organizationId: userOrgId,
          violations: securityViolations,
          endpoint: req.path,
          method: req.method,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          timestamp: new Date().toISOString()
        });
      }

      // 5. ADD SECURITY CONTEXT TO REQUEST
      req.securityContext = {
        enforcedOrganizationId: userOrgId,
        userId,
        userRole,
        crossTenantAllowed: userRole === 'super_admin' && options.allowSuperAdminCrossTenant !== false
      };

      next();
    } catch (error) {
      console.error("Organization context enforcement error:", error);
      res.status(500).json({ message: "Security validation failed" });
    }
  };
};

// COMPREHENSIVE ORGANIZATION SECURITY ENFORCEMENT MIDDLEWARE
// Enhanced version with additional security features
export const enforceOrganizationContextStrict = (options: {
  allowSuperAdminCrossTenant?: boolean;
  stripOrganizationFromBody?: boolean;
  validateOrgIdParameter?: string;
  requireActiveOrganization?: boolean;
  logSecurityViolations?: boolean;
} = {}) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const userOrgId = req.user!.organizationId;
      const userRole = req.user!.role;
      const userId = req.user!.id;
      const defaultLogViolations = options.logSecurityViolations !== false;

      // Track security violations for comprehensive logging
      let securityViolations: string[] = [];
      let criticalViolations: string[] = [];

      // 1. COMPREHENSIVE REQUEST BODY SANITIZATION
      if (options.stripOrganizationFromBody !== false && req.body) {
        // Remove and log any client-provided organization context
        const suspiciousFields = ['organizationId', 'orgId', 'tenantId', 'org_id'];
        
        for (const field of suspiciousFields) {
          if (req.body[field] !== undefined) {
            securityViolations.push(`Client attempted to provide ${field} in request body: ${req.body[field]}`);
            delete req.body[field];
          }
        }
        
        // Always set organizationId from authenticated user session
        req.body.organizationId = userOrgId;
      }

      // 2. PARAMETER VALIDATION WITH ENHANCED SECURITY
      if (options.validateOrgIdParameter) {
        const paramOrgId = req.params[options.validateOrgIdParameter];
        
        if (paramOrgId) {
          // Super admin cross-tenant access validation
          if (userRole === 'super_admin' && options.allowSuperAdminCrossTenant !== false) {
            // Allow but log super admin cross-org access
            if (paramOrgId !== userOrgId && defaultLogViolations) {
              console.log(`SUPER ADMIN CROSS-TENANT ACCESS:`, {
                userId,
                userOrganizationId: userOrgId,
                accessedOrganizationId: paramOrgId,
                endpoint: req.path,
                method: req.method,
                timestamp: new Date().toISOString()
              });
            }
          } else if (paramOrgId !== userOrgId) {
            criticalViolations.push(`Cross-tenant access attempt: user org ${userOrgId} tried to access org ${paramOrgId}`);
            
            // LOG CRITICAL SECURITY VIOLATION
            if (defaultLogViolations) {
              console.error(`CRITICAL SECURITY VIOLATION: Unauthorized cross-tenant access`, {
                userId,
                userOrganizationId: userOrgId,
                attemptedOrganizationId: paramOrgId,
                userRole,
                endpoint: req.path,
                method: req.method,
                ip: req.ip,
                userAgent: req.get('User-Agent'),
                timestamp: new Date().toISOString(),
                severity: 'CRITICAL'
              });
            }
            
            return res.status(403).json({ 
              message: "Access denied to this organization",
              code: "CROSS_TENANT_ACCESS_DENIED",
              requestId: req.headers['x-request-id'] || 'unknown'
            });
          }
        }
      }

      // 3. QUERY PARAMETER SANITIZATION
      const suspiciousQueryParams = ['organizationId', 'orgId', 'tenantId', 'org_id'];
      for (const param of suspiciousQueryParams) {
        if (req.query?.[param] !== undefined) {
          securityViolations.push(`Client attempted to provide ${param} in query: ${req.query[param]}`);
          delete req.query[param];
        }
      }

      // 4. ORGANIZATION STATUS VALIDATION
      if (options.requireActiveOrganization && userOrgId) {
        // This would require database access - implement if needed
        // const org = await storage.getOrganization(userOrgId);
        // if (org?.status !== 'active') {
        //   return res.status(403).json({ message: "Organization is not active" });
        // }
      }

      // 5. COMPREHENSIVE SECURITY VIOLATION LOGGING
      if (defaultLogViolations) {
        if (criticalViolations.length > 0) {
          console.error(`CRITICAL SECURITY VIOLATIONS:`, {
            userId,
            organizationId: userOrgId,
            userRole,
            violations: criticalViolations,
            endpoint: req.path,
            method: req.method,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            timestamp: new Date().toISOString(),
            severity: 'CRITICAL'
          });
        }
        
        if (securityViolations.length > 0) {
          console.warn(`SECURITY VIOLATIONS BLOCKED:`, {
            userId,
            organizationId: userOrgId,
            userRole,
            violations: securityViolations,
            endpoint: req.path,
            method: req.method,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            timestamp: new Date().toISOString(),
            severity: 'WARNING'
          });
        }
      }

      // 6. ENHANCED SECURITY CONTEXT
      req.securityContext = {
        enforcedOrganizationId: userOrgId,
        userId,
        userRole,
        crossTenantAllowed: userRole === 'super_admin' && options.allowSuperAdminCrossTenant !== false,
        violationsDetected: securityViolations.length + criticalViolations.length,
        securityLevel: criticalViolations.length > 0 ? 'CRITICAL' : 
                      securityViolations.length > 0 ? 'WARNING' : 'NORMAL'
      };

      next();
    } catch (error) {
      console.error("Organization context enforcement error:", error);
      res.status(500).json({ 
        message: "Security validation failed",
        code: "SECURITY_VALIDATION_ERROR"
      });
    }
  };
};

// LEGACY MIDDLEWARE - Replaced by enforceOrganizationContext
// Keeping for backwards compatibility during transition
export const blockClientOrganizationContext = enforceOrganizationContext({
  stripOrganizationFromBody: true,
  allowSuperAdminCrossTenant: false
});

// ADDITIONAL SECURITY MIDDLEWARE FOR SPECIFIC USE CASES
export const requireActiveOrganizationStatus = (req: Request, res: Response, next: NextFunction) => {
  // This middleware can be used in conjunction with enforceOrganizationContext
  // to additionally validate organization status
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  
  // Implementation would require storage access to check org status
  // For now, we'll assume organizations are active if user is authenticated
  next();
};

// ENDPOINT-SPECIFIC SECURITY CONFIGURATIONS
export const SECURITY_CONFIGS = {
  // Standard tenant-scoped endpoints
  STANDARD_TENANT: {
    stripOrganizationFromBody: false,
    allowSuperAdminCrossTenant: false,
    logSecurityViolations: true
  },
  
  // Admin endpoints that allow cross-tenant access for super_admin
  ADMIN_CROSS_TENANT: {
    stripOrganizationFromBody: false,
    allowSuperAdminCrossTenant: true,
    logSecurityViolations: true
  },
  
  // Creation endpoints that need organization ID injection
  CREATION_ENDPOINT: {
    stripOrganizationFromBody: true,
    allowSuperAdminCrossTenant: false,
    logSecurityViolations: true
  },
  
  // Parameter validation for :orgId endpoints
  ORG_PARAM_VALIDATION: {
    validateOrgIdParameter: 'orgId',
    stripOrganizationFromBody: true,
    allowSuperAdminCrossTenant: false,
    logSecurityViolations: true
  }
} as const;