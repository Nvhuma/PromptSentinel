import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { setupAuth, hashPassword } from "./auth";
import { storage } from "./storage";
import { 
  insertPolicySchema,
  insertAiUsageLogSchema, 
  insertAlertSchema,
  insertTrainingModuleSchema,
  insertTrainingCompletionSchema,
  insertComplianceReportSchema,
  insertPromptTemplateSchema,
  insertOrganizationSchema,
  insertVerificationTokenSchema,
  insertInvitationSchema
} from "@shared/schema";
import { 
  asyncHandler, 
  ApiResponse, 
  handleError, 
  AuthenticationError, 
  AuthorizationError, 
  NotFoundError, 
  ValidationError, 
  ConflictError,
  DatabaseError
} from "./utils/errorHandler";
import { sendSlackNotification } from "./slack";
import { sendEmail, generateVerificationEmail, generateInvitationEmail } from "./mailer";
import { randomBytes } from "crypto";
import { z } from "zod";
import { registerCompany, verifyDomain } from "./services/companyRegistration";
import { verifyEmailToken, getVerificationInstructions, verifyDNS } from "./services/domainVerification";
import { sendInvitation, validateInvitation, acceptInvitation, inviteUserSchema, acceptInvitationSchema } from "./services/userInvitation";
import { 
  securityMiddleware, 
  authRateLimit,
  strictAuthRateLimit,
  apiRateLimit, 
  sanitizeInput, 
  csrfProtection, 
  generateCSRFToken,
  sessionTimeoutMiddleware,
  requireRole,
  validateOrganizationAccess,
  validateInput,
  validateContent,
  validateEmailSchema,
  validateNameSchema,
  validatePasswordSchema,
  validateExtensionRequest,
  blockClientOrganizationContext,
  enforceOrganizationContext,
  enforceOrganizationContextStrict,
  SECURITY_CONFIGS,
  checkPasswordStrength
} from "./middleware";
import { auditMiddleware } from "./audit";

export function registerRoutes(app: Express): Server {
  // Setup authentication FIRST - before any middleware that uses req.isAuthenticated()
  setupAuth(app);
  
  // Apply security middleware
  app.use(securityMiddleware);
  app.use(sanitizeInput);
  app.use(validateContent);
  app.use(auditMiddleware);
  app.use(sessionTimeoutMiddleware);
  
  // Health check and API status endpoints
  app.get("/api/health", (req, res) => {
    res.json({ 
      status: "ok", 
      timestamp: new Date().toISOString(),
      version: "1.0.0",
      environment: process.env.NODE_ENV || "development"
    });
  });
  
  app.get("/api", (req, res) => {
    res.json({ 
      message: "PromptSentinel API is running",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || "development",
      endpoints: {
        authentication: {
          "POST /api/auth/register-company": {
            description: "Register a new company and admin user",
            auth: "none",
            body: {
              company: {
                name: "string (2-100 chars)",
                domain: "string (valid domain)",
                industry: "string (2-50 chars)",
                size: "enum [small, medium, large, enterprise]"
              },
              admin: {
                firstName: "string (1-50 chars)",
                lastName: "string (1-50 chars)",
                email: "string (valid email)",
                password: "string (min 8 chars)"
              }
            }
          },
          "POST /api/auth/verify-domain": {
            description: "Verify domain ownership with token",
            auth: "none",
            body: { token: "string" }
          },
          "GET /api/csrf-token": {
            description: "Get CSRF token for authenticated requests",
            auth: "session"
          }
        },
        dashboard: {
          "GET /api/dashboard/stats": {
            description: "Get organization dashboard statistics",
            auth: "required",
            response: "Organization usage statistics and metrics"
          }
        },
        users: {
          "GET /api/users": {
            description: "List users in organization",
            auth: "required",
            roles: ["super_admin", "security_admin", "team_manager"]
          },
          "POST /api/users/invite": {
            description: "Invite new user to organization",
            auth: "required",
            roles: ["super_admin", "security_admin", "team_manager"],
            csrf: true
          }
        },
        policies: {
          "GET /api/policies": {
            description: "List AI governance policies",
            auth: "required"
          },
          "POST /api/policies": {
            description: "Create new AI governance policy",
            auth: "required",
            roles: ["super_admin", "security_admin", "policy_manager"],
            csrf: true
          }
        },
        aiUsage: {
          "GET /api/ai-usage": {
            description: "Get AI usage logs for organization",
            auth: "required"
          },
          "POST /api/ai-usage": {
            description: "Log AI tool usage event",
            auth: "required",
            csrf: true,
            body: {
              aiTool: "string",
              url: "string",
              action: "string",
              hasPiiData: "boolean",
              piiDetails: "array (optional)"
            }
          }
        },
        alerts: {
          "GET /api/alerts": {
            description: "Get security alerts for organization",
            auth: "required"
          },
          "GET /api/alerts/unresolved": {
            description: "Get unresolved security alerts",
            auth: "required"
          },
          "POST /api/alerts/:id/resolve": {
            description: "Resolve a security alert",
            auth: "required",
            csrf: true
          }
        },
        training: {
          "GET /api/training/modules": {
            description: "List training modules",
            auth: "required"
          },
          "POST /api/training/modules": {
            description: "Create training module",
            auth: "required",
            roles: ["super_admin", "security_admin", "policy_manager"],
            csrf: true
          },
          "POST /api/training/complete": {
            description: "Record training completion",
            auth: "required",
            csrf: true
          },
          "GET /api/training/completions": {
            description: "Get user's training completions",
            auth: "required"
          },
          "GET /api/training/modules/:id": {
            description: "Get specific training module",
            auth: "required"
          }
        },
        compliance: {
          "GET /api/compliance/reports": {
            description: "List compliance reports",
            auth: "required",
            roles: ["super_admin", "security_admin"]
          },
          "POST /api/compliance/reports": {
            description: "Generate compliance report",
            auth: "required",
            roles: ["super_admin", "security_admin"],
            csrf: true
          },
          "GET /api/compliance/reports/:id/export": {
            description: "Export compliance report",
            auth: "required",
            roles: ["super_admin", "security_admin", "auditor"]
          }
        },
        promptTemplates: {
          "GET /api/prompt-templates": {
            description: "List approved prompt templates",
            auth: "required"
          },
          "POST /api/prompt-templates": {
            description: "Create new prompt template",
            auth: "required",
            roles: ["super_admin", "policy_manager"],
            csrf: true
          },
          "PATCH /api/prompt-templates/:id": {
            description: "Update prompt template",
            auth: "required",
            roles: ["super_admin", "policy_manager"],
            csrf: true
          },
          "DELETE /api/prompt-templates/:id": {
            description: "Delete prompt template",
            auth: "required",
            roles: ["super_admin", "policy_manager"],
            csrf: true
          }
        },
        invitations: {
          "GET /api/invitations/:token": {
            description: "Get invitation details",
            auth: "none"
          },
          "POST /api/invitations/:token/accept": {
            description: "Accept user invitation",
            auth: "none"
          },
          "GET /api/invitations/validate/:token": {
            description: "Validate invitation token",
            auth: "none"
          }
        }
      },
      security: {
        authentication: "Session-based with Passport.js",
        csrf: "CSRF tokens required for state-changing operations",
        rateLimit: "Applied to all routes with stricter limits on auth endpoints",
        validation: "Zod schema validation on all inputs",
        audit: "Comprehensive request/response logging"
      },
      roles: [
        "super_admin - Full system access",
        "security_admin - Security and compliance management",
        "policy_manager - AI policy management",
        "team_manager - Team and user management",
        "standard_employee - Basic usage access",
        "auditor - Read-only compliance access"
      ]
    });
  });

  // HTML documentation endpoint for better browser viewing
  app.get("/api/docs", (req, res) => {
    const htmlDoc = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>PromptSentinel API Documentation</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 1200px; margin: 0 auto; padding: 20px; line-height: 1.6; }
        h1, h2, h3 { color: #2563eb; }
        .endpoint { background: #f8fafc; padding: 15px; margin: 10px 0; border-radius: 8px; border-left: 4px solid #2563eb; }
        .method { display: inline-block; padding: 4px 8px; border-radius: 4px; font-weight: bold; color: white; margin-right: 10px; }
        .get { background: #10b981; }
        .post { background: #3b82f6; }
        .patch { background: #f59e0b; }
        .delete { background: #ef4444; }
        .auth-required { color: #dc2626; font-weight: bold; }
        .auth-none { color: #059669; font-weight: bold; }
        .roles { font-size: 0.875rem; color: #6b7280; margin-top: 5px; }
        pre { background: #1f2937; color: #f3f4f6; padding: 15px; border-radius: 6px; overflow-x: auto; }
        .status { display: inline-block; padding: 4px 12px; border-radius: 20px; background: #10b981; color: white; font-size: 0.875rem; }
      </style>
    </head>
    <body>
      <h1>PromptSentinel API Documentation</h1>
      <div class="status">✓ API Running</div>
      <p><strong>Version:</strong> 1.0.0 | <strong>Environment:</strong> ${process.env.NODE_ENV || "development"}</p>
      <p><strong>Backend:</strong> http://localhost:3001 | <strong>Frontend:</strong> ${process.env.CLIENT_URL || "http://localhost:5173"}</p>
      
      <h2>Overview</h2>
      <p>PromptSentinel provides comprehensive API endpoints for managing AI governance, user management, compliance monitoring, and security policies in South African businesses.</p>
      
      <h2>Authentication</h2>
      <p><strong>Type:</strong> Session-based authentication with Passport.js</p>
      <p><strong>CSRF:</strong> CSRF tokens required for state-changing operations</p>
      
      <h2>Core Endpoints</h2>
      
      <div class="endpoint">
        <span class="method get">GET</span><strong>/api/health</strong>
        <p>Health check endpoint - returns server status</p>
        <div class="auth-none">Authentication: None required</div>
      </div>
      
      <div class="endpoint">
        <span class="method get">GET</span><strong>/api</strong>
        <p>Complete API documentation in JSON format</p>
        <div class="auth-none">Authentication: None required</div>
      </div>
      
      <h2>Authentication Endpoints</h2>
      
      <div class="endpoint">
        <span class="method post">POST</span><strong>/api/auth/register-company</strong>
        <p>Register a new company and admin user</p>
        <div class="auth-none">Authentication: None required</div>
        <pre>Body: {
  "company": {
    "name": "string (2-100 chars)",
    "domain": "string (valid domain)",
    "industry": "string (2-50 chars)",
    "size": "small|medium|large|enterprise"
  },
  "admin": {
    "firstName": "string",
    "lastName": "string",
    "email": "string (valid email)",
    "password": "string (min 8 chars)"
  }
}</pre>
      </div>
      
      <div class="endpoint">
        <span class="method get">GET</span><strong>/api/csrf-token</strong>
        <p>Get CSRF token for authenticated requests</p>
        <div class="auth-required">Authentication: Required (session)</div>
      </div>
      
      <h2>Dashboard & Analytics</h2>
      
      <div class="endpoint">
        <span class="method get">GET</span><strong>/api/dashboard/stats</strong>
        <p>Get organization dashboard statistics and metrics</p>
        <div class="auth-required">Authentication: Required</div>
      </div>
      
      <h2>AI Usage & Security</h2>
      
      <div class="endpoint">
        <span class="method get">GET</span><strong>/api/ai-usage</strong>
        <p>Get AI usage logs for organization</p>
        <div class="auth-required">Authentication: Required</div>
      </div>
      
      <div class="endpoint">
        <span class="method post">POST</span><strong>/api/ai-usage</strong>
        <p>Log AI tool usage event (from Chrome extension)</p>
        <div class="auth-required">Authentication: Required | CSRF: Required</div>
        <pre>Body: {
  "aiTool": "string",
  "url": "string", 
  "action": "string",
  "hasPiiData": "boolean",
  "piiDetails": "array (optional)"
}</pre>
      </div>
      
      <div class="endpoint">
        <span class="method get">GET</span><strong>/api/alerts</strong>
        <p>Get security alerts for organization</p>
        <div class="auth-required">Authentication: Required</div>
      </div>
      
      <div class="endpoint">
        <span class="method post">POST</span><strong>/api/alerts/{id}/resolve</strong>
        <p>Resolve a security alert</p>
        <div class="auth-required">Authentication: Required | CSRF: Required</div>
      </div>
      
      <h2>User & Policy Management</h2>
      
      <div class="endpoint">
        <span class="method get">GET</span><strong>/api/users</strong>
        <p>List users in organization</p>
        <div class="auth-required">Authentication: Required</div>
        <div class="roles">Roles: super_admin, security_admin, team_manager</div>
      </div>
      
      <div class="endpoint">
        <span class="method get">GET</span><strong>/api/policies</strong>
        <p>List AI governance policies</p>
        <div class="auth-required">Authentication: Required</div>
      </div>
      
      <div class="endpoint">
        <span class="method post">POST</span><strong>/api/policies</strong>
        <p>Create new AI governance policy</p>
        <div class="auth-required">Authentication: Required | CSRF: Required</div>
        <div class="roles">Roles: super_admin, security_admin, policy_manager</div>
      </div>
      
      <h2>Training & Compliance</h2>
      
      <div class="endpoint">
        <span class="method get">GET</span><strong>/api/training/modules</strong>
        <p>List training modules</p>
        <div class="auth-required">Authentication: Required</div>
      </div>
      
      <div class="endpoint">
        <span class="method get">GET</span><strong>/api/compliance/reports</strong>
        <p>List compliance reports (POPIA/GDPR)</p>
        <div class="auth-required">Authentication: Required</div>
        <div class="roles">Roles: super_admin, security_admin</div>
      </div>
      
      <h2>User Roles</h2>
      <ul>
        <li><strong>super_admin</strong> - Full system access</li>
        <li><strong>security_admin</strong> - Security and compliance management</li>
        <li><strong>policy_manager</strong> - AI policy management</li>
        <li><strong>team_manager</strong> - Team and user management</li>
        <li><strong>standard_employee</strong> - Basic usage access</li>
        <li><strong>auditor</strong> - Read-only compliance access</li>
      </ul>
      
      <h2>Security Features</h2>
      <ul>
        <li>Rate limiting on all API endpoints</li>
        <li>CSRF protection on state-changing operations</li>
        <li>Input validation using Zod schemas</li>
        <li>Request sanitization middleware</li>
        <li>Comprehensive audit logging</li>
        <li>Multi-tenant data isolation</li>
      </ul>
      
      <h2>Quick Links</h2>
      <ul>
        <li><a href="/api">JSON API Documentation</a></li>
        <li><a href="/api/health">Health Check</a></li>
        <li><a href="${process.env.CLIENT_URL || "http://localhost:5173"}">Frontend Application</a></li>
      </ul>
      
      <hr>
      <p style="color: #6b7280; font-size: 0.875rem;">
        Generated at ${new Date().toISOString()} | 
        PromptSentinel API v1.0.0 | 
        Environment: ${process.env.NODE_ENV || "development"}
      </p>
    </body>
    </html>`;
    
    res.setHeader('Content-Type', 'text/html');
    res.send(htmlDoc);
  });
  
  // Apply rate limiting to all API routes
  app.use('/api', apiRateLimit);
  app.use('/api/login', authRateLimit);
  app.use('/api/login', strictAuthRateLimit);
  app.use('/api/register', authRateLimit);
  app.use('/api/tenants/signup', authRateLimit);
  app.use('/api/auth/register-company', authRateLimit);
  
  // Company Registration Endpoints (before CSRF protection)
  app.post("/api/auth/register-company", validateInput(z.object({
    company: z.object({
      name: z.string().min(2).max(100),
      domain: z.string().regex(/^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}$/),
      industry: z.string().min(2).max(50),
      size: z.enum(['small', 'medium', 'large', 'enterprise'])
    }),
    admin: z.object({
      firstName: z.string().min(1).max(50),
      lastName: z.string().min(1).max(50),
      email: z.string().email(),
      password: z.string().min(8)
    })
  })), registerCompany);

  app.post("/api/auth/verify-domain", validateInput(z.object({
    token: z.string()
  })), verifyDomain);

  // Email verification endpoint - SECURITY HARDENED: Enhanced audit logging
  app.post("/api/auth/verify-email/:token", 
    auditMiddleware, // SECURITY: Log all email verification attempts
    asyncHandler(async (req: Request, res: Response) => {
      const { token } = req.params;
      
      if (!token || typeof token !== 'string') {
        console.warn(`EMAIL VERIFICATION SECURITY: Invalid token format`, {
          token: typeof token === 'string' ? token.substring(0, 8) + '...' : typeof token,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        throw new ValidationError("Invalid email verification token");
      }
      
      // AUDIT LOGGING: Log email verification attempt
      console.log(`EMAIL VERIFICATION ATTEMPT:`, {
        token: token.substring(0, 8) + '...',
        ip: req.ip,
        timestamp: new Date().toISOString()
      });
      
      // Call the original verifyEmailToken function
      return verifyEmailToken(req, res);
    }));

  // DNS verification instructions - SECURITY: Public endpoint with rate limiting
  app.get("/api/auth/verification-instructions", 
    apiRateLimit, // Apply rate limiting to prevent abuse
    auditMiddleware, // SECURITY: Log all verification instruction requests
    asyncHandler(async (req: Request, res: Response) => {
      // AUDIT LOGGING: Log verification instructions access
      console.log(`VERIFICATION INSTRUCTIONS ACCESSED:`, {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        timestamp: new Date().toISOString()
      });
      
      // Call the original getVerificationInstructions function
      return getVerificationInstructions(req, res);
    }));

  // DNS verification check - SECURITY CRITICAL: Organization validation required
  app.post("/api/auth/verify-dns", 
    validateInput(z.object({
      organizationId: z.string(),
      domain: z.string()
    })),
    enforceOrganizationContext({ 
      stripOrganizationFromBody: false, // Keep organizationId for DNS verification
      allowSuperAdminCrossTenant: true // Allow super_admin cross-org DNS verification
    }),
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }
      
      // SECURITY: Use enforced organization ID from middleware
      const secureOrgId = req.securityContext!.enforcedOrganizationId;
      
      // Validate that the organizationId in the request matches the enforced one
      if (req.body.organizationId !== secureOrgId) {
        console.error(`DNS verification security violation: organizationId mismatch`, {
          userId: req.user!.id,
          userOrgId: secureOrgId,
          requestedOrgId: req.body.organizationId,
          timestamp: new Date().toISOString()
        });
        throw new AuthorizationError("Organization ID mismatch");
      }
      
      // Call the original verifyDNS function with validated data
      return verifyDNS(req, res);
    }));
  
  // Apply CSRF protection after public endpoints
  app.use(generateCSRFToken);
  
  // CSRF token endpoint for frontend API client - SECURITY HARDENED
  app.get("/api/csrf-token", 
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError("Authentication required for CSRF token");
      }
      
      // AUDIT LOGGING: Log CSRF token requests (but don't log the actual token)
      console.log(`CSRF TOKEN REQUESTED:`, {
        userId: req.user!.id,
        organizationId: req.user!.organizationId,
        ip: req.ip,
        timestamp: new Date().toISOString()
      });
      
      res.json(ApiResponse.success({ token: req.session?.csrfToken }));
    }));
  
  // Password strength check endpoint - SECURITY: Public with rate limiting
  app.post("/api/auth/check-password-strength", 
    apiRateLimit, // Apply rate limiting to prevent abuse
    validateInput(z.object({
      password: z.string().max(128) // Prevent extremely long passwords for DoS
    })), 
    asyncHandler(async (req: Request, res: Response) => {
      const { password } = req.body;
      
      // SECURITY: Don't log the actual password, just that a check was performed
      console.log(`PASSWORD STRENGTH CHECK:`, {
        passwordLength: password.length,
        ip: req.ip,
        timestamp: new Date().toISOString()
      });
      
      const strength = checkPasswordStrength(password);
      res.json(ApiResponse.success(strength));
    }));

  // Dashboard statistics
  app.get("/api/dashboard/stats", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }
      
      // Use SECURE organization ID from middleware
      const secureOrgId = req.securityContext!.enforcedOrganizationId;
      const stats = await storage.getOrganizationStats(secureOrgId);
      res.json(ApiResponse.success(stats));
    }));

  // AI Usage Logs - Chrome Extension Endpoint (Security Critical)
  app.post("/api/ai-usage", 
    validateExtensionRequest, // Enforces server-side organization context
    csrfProtection, 
    validateInput(insertAiUsageLogSchema.omit({ userId: true, organizationId: true })), 
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }

      // organizationId is already securely set by validateExtensionRequest middleware
      const validatedData = {
        ...req.body,
        userId: req.user!.id
        // organizationId is already set by middleware
      };
      
      const log = await storage.createAiUsageLog(validatedData);
      
      // Check for violations and create alerts if needed
      if (log.hasPiiData) {
        await storage.createAlert({
          organizationId: log.organizationId, // Use organization ID from the created log (already secure)
          userId: req.user!.id,
          title: "PII Data Detected",
          description: `User ${req.user!.email} accessed ${log.aiTool} with potentially sensitive data`,
          severity: "high",
          violationType: "pii_detected",
          aiTool: log.aiTool,
          metadata: { 
            logId: log.id, 
            piiDetails: log.piiDetails || undefined,
            url: log.url || undefined,
            piiTypes: Array.isArray(log.piiDetails) ? log.piiDetails.map((p: any) => p.type) : []
          }
        });
      }
      
      res.status(201).json(ApiResponse.success(log, { created: true }));
    })
  );

  app.get("/api/ai-usage", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }
      
      // Use SECURE organization ID from middleware
      const secureOrgId = req.securityContext!.enforcedOrganizationId;
      const logs = await storage.getAiUsageLogsByOrganization(secureOrgId);
      res.json(ApiResponse.success(logs));
    }));

  // Alerts
  app.get("/api/alerts", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }
      
      // Use SECURE organization ID from middleware
      const secureOrgId = req.securityContext!.enforcedOrganizationId;
      const alerts = await storage.getAlertsByOrganization(secureOrgId);
      res.json(ApiResponse.success(alerts));
    }));

  app.get("/api/alerts/unresolved", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }
      
      // Use SECURE organization ID from middleware
      const secureOrgId = req.securityContext!.enforcedOrganizationId;
      const alerts = await storage.getUnresolvedAlerts(secureOrgId);
      res.json(ApiResponse.success(alerts));
    }));

  app.post("/api/alerts/:id/resolve", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    csrfProtection, 
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }
      
      // Use SECURE organization ID from middleware
      const secureOrgId = req.securityContext!.enforcedOrganizationId;
      const alert = await storage.resolveAlert(req.params.id, req.user!.id, secureOrgId);
      if (!alert) {
        throw new NotFoundError("Alert not found or access denied");
      }
      res.json(ApiResponse.success(alert));
    })
  );

  // Policies
  app.get("/api/policies", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);
      
      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const policies = await storage.getPoliciesByOrganization(secureOrgId);
        res.json(policies);
      } catch (error) {
        console.error("Error fetching policies:", error);
        res.status(500).json({ message: "Failed to fetch policies" });
      }
    });

  app.post("/api/policies", 
    enforceOrganizationContext(),
    csrfProtection, 
    requireRole(['super_admin', 'security_admin', 'policy_manager']), 
    validateInput(insertPolicySchema.omit({ organizationId: true, createdBy: true })), 
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);

      try {
        // organizationId is already securely set by enforceOrganizationContext middleware
        const validatedData = insertPolicySchema.parse({
          ...req.body,
          createdBy: req.user!.id
        });
        
        const policy = await storage.createPolicy(validatedData);
        res.status(201).json(policy);
      } catch (error) {
        console.error("Error creating policy:", error);
        res.status(400).json({ message: "Invalid request data" });
      }
    });

  // Users management
  app.get("/api/users", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    requireRole(['super_admin', 'security_admin', 'team_manager']), 
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);

      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const users = await storage.getUsersByOrganization(secureOrgId);
        // Remove passwords from response
        const safeUsers = users.map(({ password, ...user }) => user);
        res.json(safeUsers);
      } catch (error) {
        console.error("Error fetching users:", error);
        res.status(500).json({ message: "Failed to fetch users" });
      }
    });

  // Training modules
  app.get("/api/training/modules", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);
      
      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const modules = await storage.getTrainingModulesByOrganization(secureOrgId);
        res.json(modules);
      } catch (error) {
        console.error("Error fetching training modules:", error);
        res.status(500).json({ message: "Failed to fetch training modules" });
      }
    });

  app.post("/api/training/modules", 
    enforceOrganizationContext(),
    csrfProtection, 
    requireRole(['super_admin', 'security_admin', 'policy_manager']), 
    validateInput(insertTrainingModuleSchema.omit({ organizationId: true })), 
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);

      try {
        // organizationId is already securely set by enforceOrganizationContext middleware
        const validatedData = insertTrainingModuleSchema.parse(req.body);
        
        const module = await storage.createTrainingModule(validatedData);
        res.status(201).json(module);
      } catch (error) {
        console.error("Error creating training module:", error);
        res.status(400).json({ message: "Invalid request data" });
      }
    });

  app.post("/api/training/complete", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    csrfProtection, 
    validateInput(insertTrainingCompletionSchema.omit({ userId: true })), 
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }

      try {
        const validatedData = {
          ...req.body,
          userId: req.user!.id
        };
        
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const completion = await storage.createTrainingCompletion(validatedData, secureOrgId);
        res.status(201).json(ApiResponse.success(completion, { created: true }));
      } catch (error) {
        if (error instanceof Error && (error.message.includes("not found") || error.message.includes("access denied"))) {
          throw new NotFoundError(error.message);
        }
        throw new ValidationError("Invalid training completion data");
      }
    })
  );

  app.get("/api/training/completions", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }
      
      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const completions = await storage.getTrainingCompletionsByUser(req.user!.id, secureOrgId);
        res.json(ApiResponse.success(completions));
      } catch (error) {
        console.error("Error fetching training completions:", error);
        throw new DatabaseError("Failed to fetch training completions");
      }
    })
  );

  // Compliance reports
  app.get("/api/compliance/reports", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    requireRole(['super_admin', 'security_admin']), 
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);

      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const reports = await storage.getComplianceReportsByOrganization(secureOrgId);
        res.json(reports);
      } catch (error) {
        console.error("Error fetching compliance reports:", error);
        res.status(500).json({ message: "Failed to fetch compliance reports" });
      }
    });

  app.post("/api/compliance/reports", 
    enforceOrganizationContext(),
    csrfProtection, 
    requireRole(['super_admin', 'security_admin']), 
    validateInput(insertComplianceReportSchema.omit({ organizationId: true, generatedBy: true })), 
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);

      try {
        // organizationId is already securely set by enforceOrganizationContext middleware
        const validatedData = insertComplianceReportSchema.parse({
          ...req.body,
          generatedBy: req.user!.id
        });
        
        const report = await storage.createComplianceReport(validatedData);
        res.status(201).json(report);
      } catch (error) {
        console.error("Error creating compliance report:", error);
        res.status(400).json({ message: "Invalid request data" });
      }
    });

  // Prompt Templates
  app.get("/api/prompt-templates", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);
      
      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const templates = await storage.getPromptTemplatesByOrganization(secureOrgId);
        res.json(templates);
      } catch (error) {
        console.error("Error fetching prompt templates:", error);
        res.status(500).json({ message: "Failed to fetch prompt templates" });
      }
    });

  app.post("/api/prompt-templates", 
    enforceOrganizationContext(),
    csrfProtection, 
    requireRole(['super_admin', 'policy_manager']), 
    validateInput(insertPromptTemplateSchema.omit({ organizationId: true, createdBy: true })), 
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);

      try {
        // organizationId is already securely set by enforceOrganizationContext middleware
        const validatedData = insertPromptTemplateSchema.parse({
          ...req.body,
          createdBy: req.user!.id
        });
        
        const template = await storage.createPromptTemplate(validatedData);
        res.status(201).json(template);
      } catch (error) {
        console.error("Error creating prompt template:", error);
        res.status(400).json({ message: "Invalid request data" });
      }
    });

  app.patch("/api/prompt-templates/:id", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    csrfProtection, 
    requireRole(['super_admin', 'policy_manager']),
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);

      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const template = await storage.updatePromptTemplate(req.params.id, req.body, secureOrgId);
        if (!template) {
          return res.status(404).json({ message: "Template not found or access denied" });
        }
        res.json(template);
      } catch (error) {
        console.error("Error updating prompt template:", error);
        res.status(500).json({ message: "Failed to update template" });
      }
    });

  app.delete("/api/prompt-templates/:id", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    csrfProtection, 
    requireRole(['super_admin', 'policy_manager']),
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);

      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const deleted = await storage.deletePromptTemplate(req.params.id, secureOrgId);
        if (!deleted) {
          return res.status(404).json({ message: "Template not found or access denied" });
        }
        res.sendStatus(204);
      } catch (error) {
        console.error("Error deleting prompt template:", error);
        res.status(500).json({ message: "Failed to delete template" });
      }
    });

  // Training module by ID
  app.get("/api/training/modules/:id", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }
      
      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const module = await storage.getTrainingModule(req.params.id, secureOrgId);
        
        if (!module) {
          throw new NotFoundError("Training module not found or access denied");
        }
        
        res.json(ApiResponse.success(module));
      } catch (error) {
        if (error instanceof NotFoundError) {
          throw error;
        }
        console.error("Error fetching training module:", error);
        throw new DatabaseError("Failed to fetch training module");
      }
    })
  );

  // Training completions by module (admin only)
  app.get("/api/training/modules/:id/completions", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    requireRole(['super_admin', 'security_admin', 'policy_manager', 'team_manager']),
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }
      
      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const completions = await storage.getTrainingCompletionsByModule(req.params.id, secureOrgId);
        res.json(ApiResponse.success(completions));
      } catch (error) {
        console.error("Error fetching training completions by module:", error);
        throw new DatabaseError("Failed to fetch training completions");
      }
    })
  );

  // User training progress
  app.get("/api/training/progress", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }
      
      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const progress = await storage.getTrainingProgress(req.user!.id, secureOrgId);
        res.json(ApiResponse.success(progress));
      } catch (error) {
        console.error("Error fetching training progress:", error);
        throw new DatabaseError("Failed to fetch training progress");
      }
    })
  );

  // Organization training statistics (admin only)
  app.get("/api/training/stats", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    requireRole(['super_admin', 'security_admin', 'policy_manager', 'team_manager']),
    asyncHandler(async (req: Request, res: Response) => {
      if (!req.isAuthenticated()) {
        throw new AuthenticationError();
      }
      
      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const stats = await storage.getOrganizationTrainingStats(secureOrgId);
        res.json(ApiResponse.success(stats));
      } catch (error) {
        console.error("Error fetching organization training stats:", error);
        throw new DatabaseError("Failed to fetch training statistics");
      }
    })
  );

  // PDF Export for compliance reports
  app.get("/api/compliance/reports/:id/export", 
    enforceOrganizationContext({ stripOrganizationFromBody: false }),
    requireRole(['super_admin', 'security_admin', 'auditor']),
    async (req, res) => {
      if (!req.isAuthenticated()) return res.sendStatus(401);

      try {
        // Use SECURE organization ID from middleware
        const secureOrgId = req.securityContext!.enforcedOrganizationId;
        const reports = await storage.getComplianceReportsByOrganization(secureOrgId);
        const report = reports.find(r => r.id === req.params.id);
        
        if (!report) {
          return res.status(404).json({ message: "Report not found" });
        }
        
        // For now, return the report data - frontend will handle PDF generation
        res.json({ report, organization: await storage.getOrganization(secureOrgId) });
      } catch (error) {
        console.error("Error exporting compliance report:", error);
        res.status(500).json({ message: "Failed to export report" });
      }
    });

  // Slack notification integration in alerts
  const originalCreateAlert = storage.createAlert.bind(storage);
  storage.createAlert = async (alert) => {
    const createdAlert = await originalCreateAlert(alert);
    
    // Send Slack notification for high/critical alerts
    if (['high', 'critical'].includes(alert.severity) && process.env.SLACK_BOT_TOKEN) {
      try {
        const user = alert.userId ? await storage.getUser(alert.userId) : null;
        const org = await storage.getOrganization(alert.organizationId);
        
        if (user && org) {
          await sendSlackNotification({
            type: alert.violationType as any,
            user: {
              firstName: user.firstName,
              lastName: user.lastName,
              email: user.email,
              department: user.department || null,
            },
            details: {
              tool: alert.aiTool,
              severity: alert.severity,
              timestamp: new Date(),
              ...(alert.metadata as any),
            },
            organizationName: org.name,
          });
        }
      } catch (error) {
        console.error("Failed to send Slack notification:", error);
      }
    }
    
    return createdAlert;
  };

  // Tenant Registration - SECURITY HARDENED: Enhanced validation and audit logging
  app.post("/api/tenants/signup", 
    authRateLimit, // Apply strict rate limiting for tenant creation
    validateInput(z.object({
      orgName: validateNameSchema,
      domain: z.string().min(3).max(100).regex(/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/),
      industry: z.string().min(1).max(100),
      size: z.enum(['1-10', '10-50', '50-200', '200-1000', '1000+']),
      adminFirstName: validateNameSchema,
      adminLastName: validateNameSchema,
      adminEmail: validateEmailSchema,
      adminPassword: validatePasswordSchema,
      termsAccepted: z.boolean().refine(val => val === true, 'Terms must be accepted')
    })), 
    auditMiddleware, // SECURITY: Add comprehensive audit logging
    asyncHandler(async (req: Request, res: Response) => {
      const { 
        orgName, 
        domain, 
        industry, 
        size, 
        adminFirstName, 
        adminLastName, 
        adminEmail, 
        adminPassword, 
        termsAccepted 
      } = req.body;

      // SECURITY: Enhanced validation - Zod schema already validates required fields
      // Additional business logic validation

      // SECURITY: Validate admin email matches organization domain
      const emailDomain = adminEmail.split('@')[1];
      if (emailDomain !== domain) {
        console.warn(`TENANT SIGNUP SECURITY: Email domain mismatch`, {
          requestedDomain: domain,
          emailDomain,
          adminEmail,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        throw new ValidationError("Admin email must match organization domain");
      }

      // SECURITY: Check for existing organization and user with comprehensive logging
      const existingOrg = await storage.getOrganizationByDomain(domain);
      if (existingOrg) {
        console.warn(`TENANT SIGNUP SECURITY: Duplicate organization domain attempt`, {
          domain,
          existingOrgId: existingOrg.id,
          adminEmail,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        throw new ConflictError("Organization with this domain already exists");
      }

      const existingUser = await storage.getUserByEmail(adminEmail);
      if (existingUser) {
        console.warn(`TENANT SIGNUP SECURITY: Duplicate user email attempt`, {
          adminEmail,
          existingUserId: existingUser.id,
          existingUserOrgId: existingUser.organizationId,
          domain,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        throw new ConflictError("User with this email already exists");
      }

      // Create organization with pending status
      const org = await storage.createOrganization({
        name: orgName,
        domain,
        industry,
        size,
        settings: {}
      });

      // Create admin user
      const user = await storage.createUser({
        username: adminEmail,
        email: adminEmail,
        password: await hashPassword(req.body.adminPassword),
        firstName: adminFirstName,
        lastName: adminLastName,
        role: "super_admin",
        organizationId: org.id,
        department: "Administration",
        isActive: true
      });

      // Generate verification token
      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24); // 24 hour expiry

      await storage.createVerificationToken({
        organizationId: org.id,
        token,
        type: "domain_verification",
        expiresAt,
        used: false
      });

      // Send verification email
      const verificationUrl = `${process.env.REPLIT_DOMAINS || 'http://localhost:5000'}/verify-domain?token=${token}`;
      const emailOptions = generateVerificationEmail(org.name, verificationUrl);
      emailOptions.to = adminEmail;
      await sendEmail(emailOptions);
      
      // AUDIT LOGGING: Log successful organization creation
      console.log(`TENANT CREATED SUCCESSFULLY:`, {
        organizationId: org.id,
        orgName,
        domain,
        adminEmail,
        adminUserId: user.id,
        verificationToken: token,
        ip: req.ip,
        timestamp: new Date().toISOString()
      });
      
      // In development, also log the verification URL for easy testing
      if (process.env.NODE_ENV === 'development') {
        console.log('🔗 Verification URL for testing:', verificationUrl);
      }

      res.status(201).json(ApiResponse.success({
        message: "Organization created successfully. Please check your email to verify your domain.",
        organizationId: org.id,
        requiresVerification: true
      }, { created: true }));
    }))

  // Domain Verification - SECURITY HARDENED: Enhanced validation and audit logging
  app.get("/api/tenants/verify", 
    auditMiddleware, // SECURITY: Log all verification attempts
    asyncHandler(async (req: Request, res: Response) => {
      const { token } = req.query;
      
      if (!token || typeof token !== 'string') {
        console.warn(`DOMAIN VERIFICATION SECURITY: Invalid token format`, {
          token: typeof token === 'string' ? token.substring(0, 8) + '...' : typeof token,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        throw new ValidationError("Invalid verification token");
      }

      // SECURITY: Get verification token with comprehensive validation
      const verificationToken = await storage.getVerificationToken(token);
      if (!verificationToken) {
        console.warn(`DOMAIN VERIFICATION SECURITY: Token not found`, {
          token: token.substring(0, 8) + '...',
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        throw new NotFoundError("Verification token not found");
      }

      // SECURITY: Validate token state with audit logging
      if (verificationToken.used) {
        console.warn(`DOMAIN VERIFICATION SECURITY: Token already used`, {
          tokenId: verificationToken.id,
          organizationId: verificationToken.organizationId,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        throw new ConflictError("Verification token already used");
      }

      if (new Date() > verificationToken.expiresAt) {
        console.warn(`DOMAIN VERIFICATION SECURITY: Token expired`, {
          tokenId: verificationToken.id,
          organizationId: verificationToken.organizationId,
          expiresAt: verificationToken.expiresAt,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        throw new ValidationError("Verification token expired");
      }

      // SECURITY: Update organization status with validation
      await storage.updateOrganization(verificationToken.organizationId, {
        status: "active"
      });

      // Mark token as used
      await storage.markVerificationTokenUsed(verificationToken.id);
      
      // AUDIT LOGGING: Log successful domain verification
      console.log(`DOMAIN VERIFIED SUCCESSFULLY:`, {
        tokenId: verificationToken.id,
        organizationId: verificationToken.organizationId,
        ip: req.ip,
        timestamp: new Date().toISOString()
      });

      res.json(ApiResponse.success({
        message: "Domain verified successfully. You can now log in.",
        organizationId: verificationToken.organizationId,
        verified: true
      }));
    }))

  // Create Invitation - SECURITY CRITICAL ENDPOINT
  app.post("/api/tenants/:orgId/invitations", 
    enforceOrganizationContext({ 
      validateOrgIdParameter: 'orgId',
      allowSuperAdminCrossTenant: false, // SECURITY: Prevent cross-tenant invitations
      stripOrganizationFromBody: true
    }),
    csrfProtection, 
    requireRole(['super_admin', 'team_manager', 'security_admin']),
    auditMiddleware, // SECURITY: Add audit logging
    async (req, res) => {

    try {
      const { firstName, lastName, email, role } = req.body;
      
      // SECURITY: Import role validation from invitation service
      const { canInviteRole } = await import('./services/userInvitation');
      
      // CRITICAL SECURITY: Validate role escalation prevention
      const validRoles = ['super_admin', 'security_admin', 'policy_manager', 'team_manager', 'standard_employee', 'auditor'];
      if (!validRoles.includes(role)) {
        return res.status(400).json({ 
          message: "Invalid role specified",
          validRoles 
        });
      }
      
      // CRITICAL SECURITY: Prevent role escalation
      if (!canInviteRole(req.user!.role, role)) {
        // LOG SECURITY VIOLATION
        console.error(`CRITICAL SECURITY VIOLATION: Role escalation attempt in invitation`, {
          inviterUserId: req.user!.id,
          inviterRole: req.user!.role,
          inviterOrganizationId: req.user!.organizationId,
          attemptedRole: role,
          targetEmail: email,
          secureOrgId: req.securityContext!.enforcedOrganizationId,
          endpoint: req.path,
          method: req.method,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          timestamp: new Date().toISOString()
        });
        
        return res.status(403).json({ 
          message: `Access denied: Cannot invite users with role '${role}'. Your role '${req.user!.role}' can only invite users with equal or lower privileges.`,
          code: 'ROLE_ESCALATION_DENIED'
        });
      }

      // SECURITY: Check if user already exists in ANY organization
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        // AUDIT LOGGING: Log attempt to invite existing user
        console.warn(`INVITATION SECURITY: Attempt to invite existing user`, {
          inviterUserId: req.user!.id,
          organizationId: req.securityContext!.enforcedOrganizationId,
          attemptedEmail: email,
          existingUserOrganizationId: existingUser.organizationId,
          timestamp: new Date().toISOString()
        });
        
        return res.status(400).json({ 
          message: "User with this email already exists in the system",
          code: 'USER_ALREADY_EXISTS'
        });
      }

      // Generate invitation token
      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 day expiry

      // Use SECURE organization ID from middleware, not client parameter
      const secureOrgId = req.securityContext!.enforcedOrganizationId;

      // SECURITY: Create invitation with validated role
      const invitation = await storage.createInvitation({
        organizationId: secureOrgId, // SECURITY: Use middleware-enforced organization ID
        email,
        firstName,
        lastName,
        role: role as any, // Role already validated above
        token,
        invitedBy: req.user!.id,
        expiresAt
      });
      
      // AUDIT LOGGING: Log successful invitation creation
      console.log(`INVITATION CREATED:`, {
        invitationId: invitation.id,
        inviterUserId: req.user!.id,
        inviterRole: req.user!.role,
        secureOrganizationId: secureOrgId,
        invitedEmail: email,
        invitedRole: role,
        expiresAt: invitation.expiresAt,
        endpoint: req.path,
        timestamp: new Date().toISOString()
      });

      // Get organization details using SECURE organization ID
      const org = await storage.getOrganization(secureOrgId);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }

      // Send invitation email
      const acceptUrl = `${process.env.REPLIT_DOMAINS || 'http://localhost:5000'}/accept-invitation/${token}`;
      const emailOptions = generateInvitationEmail(
        firstName,
        org.name,
        `${req.user!.firstName} ${req.user!.lastName}`,
        acceptUrl
      );
      emailOptions.to = email;
      await sendEmail(emailOptions);

      res.status(201).json({ 
        message: "Invitation sent successfully",
        invitation: {
          id: invitation.id,
          email: invitation.email,
          firstName: invitation.firstName,
          lastName: invitation.lastName,
          role: invitation.role,
          expiresAt: invitation.expiresAt
        }
      });
    } catch (error) {
      console.error("Error creating invitation:", error);
      res.status(500).json({ message: "Failed to create invitation" });
    }
  });

  // Get Invitations - SECURITY PROTECTED ENDPOINT
  app.get("/api/tenants/:orgId/invitations",
    enforceOrganizationContext({ 
      validateOrgIdParameter: 'orgId',
      allowSuperAdminCrossTenant: false, // SECURITY: Block cross-tenant access
      stripOrganizationFromBody: false
    }),
    requireRole(['super_admin', 'team_manager', 'security_admin']),
    auditMiddleware, // SECURITY: Add audit logging
    async (req, res) => {
    try {
      // SECURITY: Use SECURE organization ID from middleware, not client parameter
      const secureOrgId = req.securityContext!.enforcedOrganizationId;
      
      // AUDIT LOGGING: Log invitation list access
      console.log(`INVITATIONS ACCESSED:`, {
        userId: req.user!.id,
        userRole: req.user!.role,
        organizationId: secureOrgId,
        endpoint: req.path,
        timestamp: new Date().toISOString()
      });
      
      const invitations = await storage.getInvitationsByOrganization(secureOrgId);
      
      // SECURITY: Filter out sensitive data and add security metadata
      const sanitizedInvitations = invitations.map(invitation => ({
        id: invitation.id,
        email: invitation.email,
        firstName: invitation.firstName,
        lastName: invitation.lastName,
        role: invitation.role,
        status: invitation.status || 'pending',
        createdAt: invitation.createdAt,
        expiresAt: invitation.expiresAt,
        acceptedAt: invitation.acceptedAt,
        // Exclude sensitive token and internal IDs
      }));
      
      res.json(sanitizedInvitations);
    } catch (error) {
      console.error("Error fetching invitations:", error);
      res.status(500).json({ message: "Failed to fetch invitations" });
    }
  });

  // Accept Invitation - PUBLIC ENDPOINT WITH SECURITY VALIDATION
  app.post("/api/invitations/:token/accept", 
    // Note: This endpoint is intentionally public (no authentication required)
    // but has strict validation and audit logging
    auditMiddleware, // SECURITY: Log all invitation acceptance attempts
    validateInput(z.object({
      password: z.string().min(12).regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
        'Password must contain at least: 1 lowercase letter, 1 uppercase letter, 1 number, and 1 special character'
      )
    })),
    async (req, res) => {
    try {
      const { token } = req.params;
      const { password } = req.body;

      if (!password || !token) {
        return res.status(400).json({ 
          message: "Password and invitation token are required",
          code: 'MISSING_REQUIRED_FIELDS'
        });
      }

      // SECURITY: Get invitation with comprehensive validation
      const invitation = await storage.getInvitation(token);
      if (!invitation) {
        // AUDIT LOGGING: Log invalid token attempts
        console.warn(`INVITATION SECURITY: Invalid token access attempt`, {
          token: token.substring(0, 8) + '...', // Log partial token for security
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          timestamp: new Date().toISOString()
        });
        
        return res.status(404).json({ 
          message: "Invalid or expired invitation token",
          code: 'INVALID_INVITATION_TOKEN'
        });
      }

      // SECURITY: Validate invitation state
      if (invitation.acceptedAt) {
        console.warn(`INVITATION SECURITY: Attempt to accept already used invitation`, {
          invitationId: invitation.id,
          organizationId: invitation.organizationId,
          email: invitation.email,
          originalAcceptedAt: invitation.acceptedAt,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        
        return res.status(400).json({ 
          message: "This invitation has already been used",
          code: 'INVITATION_ALREADY_ACCEPTED'
        });
      }

      // SECURITY: Check invitation expiration
      if (new Date() > invitation.expiresAt) {
        console.warn(`INVITATION SECURITY: Expired invitation access attempt`, {
          invitationId: invitation.id,
          organizationId: invitation.organizationId,
          email: invitation.email,
          expiresAt: invitation.expiresAt,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        
        return res.status(400).json({ 
          message: "Invitation has expired",
          code: 'INVITATION_EXPIRED',
          expiresAt: invitation.expiresAt
        });
      }

      // SECURITY: Validate organization exists and is active
      const organization = await storage.getOrganization(invitation.organizationId);
      if (!organization || organization.status !== 'active') {
        console.error(`INVITATION SECURITY: Attempt to accept invitation for inactive organization`, {
          invitationId: invitation.id,
          organizationId: invitation.organizationId,
          organizationStatus: organization?.status || 'not_found',
          email: invitation.email,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        
        return res.status(400).json({ 
          message: "Organization is not active",
          code: 'ORGANIZATION_INACTIVE'
        });
      }

      // SECURITY: Double-check user doesn't already exist
      const existingUser = await storage.getUserByEmail(invitation.email);
      if (existingUser) {
        console.error(`INVITATION SECURITY: Attempt to create user that already exists`, {
          invitationId: invitation.id,
          email: invitation.email,
          existingUserId: existingUser.id,
          existingUserOrgId: existingUser.organizationId,
          invitationOrgId: invitation.organizationId,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        
        return res.status(409).json({ 
          message: "A user with this email already exists",
          code: 'USER_ALREADY_EXISTS'
        });
      }

      // Create user account with security validation
      const user = await storage.createUser({
        username: invitation.email, // Use email as username for consistency
        email: invitation.email,
        password: await hashPassword(password),
        firstName: invitation.firstName,
        lastName: invitation.lastName,
        role: invitation.role,
        organizationId: invitation.organizationId, // SECURITY: Use invitation's organization ID
        department: invitation.department || "",
        isActive: true
      });

      // Mark invitation as accepted
      await storage.markInvitationAccepted(invitation.id);
      
      // AUDIT LOGGING: Log successful user creation from invitation
      console.log(`INVITATION ACCEPTED: User created successfully`, {
        invitationId: invitation.id,
        userId: user.id,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
        organizationName: organization.name,
        invitedBy: invitation.invitedBy,
        ip: req.ip,
        timestamp: new Date().toISOString()
      });

      res.status(201).json({ 
        message: "Account created successfully. You can now log in.",
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          organizationId: user.organizationId,
          organizationName: organization.name
        },
        success: true
      });
    } catch (error) {
      console.error("Error accepting invitation:", error);
      res.status(500).json({ message: "Failed to accept invitation" });
    }
  });

  // Get Invitation Details (for displaying in UI) - PUBLIC ENDPOINT WITH SECURITY
  app.get("/api/invitations/:token", 
    auditMiddleware, // SECURITY: Log all invitation detail requests
    async (req, res) => {
    try {
      const { token } = req.params;

      if (!token || typeof token !== 'string' || token.length < 10) {
        return res.status(400).json({ 
          message: "Invalid invitation token format",
          code: 'INVALID_TOKEN_FORMAT'
        });
      }

      // SECURITY: Get invitation with validation
      const invitation = await storage.getInvitation(token);
      if (!invitation) {
        // AUDIT LOGGING: Log invalid token access attempts
        console.warn(`INVITATION SECURITY: Invalid token details request`, {
          token: token.substring(0, 8) + '...', // Log partial token for security
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          timestamp: new Date().toISOString()
        });
        
        return res.status(404).json({ 
          message: "Invitation not found or expired",
          code: 'INVITATION_NOT_FOUND'
        });
      }

      // SECURITY: Get organization details and validate it exists
      const org = await storage.getOrganization(invitation.organizationId);
      if (!org) {
        console.error(`INVITATION SECURITY: Invitation references non-existent organization`, {
          invitationId: invitation.id,
          organizationId: invitation.organizationId,
          email: invitation.email,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        
        return res.status(404).json({ 
          message: "Organization not found",
          code: 'ORGANIZATION_NOT_FOUND'
        });
      }

      // SECURITY: Don't send invitation details if already accepted
      if (invitation.acceptedAt) {
        console.warn(`INVITATION SECURITY: Details requested for already accepted invitation`, {
          invitationId: invitation.id,
          organizationId: invitation.organizationId,
          email: invitation.email,
          acceptedAt: invitation.acceptedAt,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        
        return res.status(400).json({ 
          message: "This invitation has already been used",
          code: 'INVITATION_ALREADY_ACCEPTED'
        });
      }

      // SECURITY: Check if expired
      if (new Date() > invitation.expiresAt) {
        console.warn(`INVITATION SECURITY: Details requested for expired invitation`, {
          invitationId: invitation.id,
          organizationId: invitation.organizationId,
          email: invitation.email,
          expiresAt: invitation.expiresAt,
          ip: req.ip,
          timestamp: new Date().toISOString()
        });
        
        return res.status(400).json({ 
          message: "Invitation has expired",
          code: 'INVITATION_EXPIRED',
          expiresAt: invitation.expiresAt
        });
      }

      // AUDIT LOGGING: Log successful invitation details access
      console.log(`INVITATION DETAILS ACCESSED:`, {
        invitationId: invitation.id,
        organizationId: invitation.organizationId,
        email: invitation.email,
        role: invitation.role,
        ip: req.ip,
        timestamp: new Date().toISOString()
      });

      // SECURITY: Return sanitized invitation details
      res.json({
        email: invitation.email,
        firstName: invitation.firstName,
        lastName: invitation.lastName,
        role: invitation.role,
        organizationName: org.name,
        organizationDomain: org.domain,
        expiresAt: invitation.expiresAt,
        valid: true
      });
    } catch (error) {
      console.error("Error fetching invitation:", error);
      res.status(500).json({ 
        message: "Failed to fetch invitation details",
        code: 'INTERNAL_ERROR'
      });
    }
  });

  // User Invitation Endpoints - SECURITY CRITICAL
  app.post("/api/users/invite", 
    enforceOrganizationContext({ 
      stripOrganizationFromBody: true,
      allowSuperAdminCrossTenant: false // SECURITY: Prevent cross-tenant invitations
    }),
    csrfProtection, 
    requireRole(['super_admin', 'security_admin', 'team_manager']),
    validateInput(inviteUserSchema),
    auditMiddleware, // SECURITY: Add audit logging
    sendInvitation
  );

  app.get("/api/invitations/validate/:token", 
    auditMiddleware, // SECURITY: Log validation attempts
    validateInvitation
  );

  app.post("/api/invitations/accept/:token",
    auditMiddleware, // SECURITY: Log acceptance attempts
    validateInput(acceptInvitationSchema),
    acceptInvitation
  );

  // Fallback root route for when Vite middleware is not active (dual-server mode)
  // This ensures the server responds to GET / requests even in development
  app.get("/", (req, res) => {
    if (process.env.NODE_ENV === "development" && process.env.VITE_DEV_MODE === "false") {
      // In dual-server mode, serve comprehensive API documentation
      res.json({
        name: "PromptSentinel API",
        description: "GenAI governance and compliance platform for South African businesses",
        version: "1.0.0",
        status: "running",
        environment: process.env.NODE_ENV || "development",
        server: {
          mode: "dual-server",
          backend: "http://localhost:3001",
          frontend: process.env.CLIENT_URL || "http://localhost:5173"
        },
        documentation: {
          overview: "PromptSentinel provides comprehensive API endpoints for managing AI governance, user management, compliance monitoring, and security policies.",
          authentication: {
            type: "session-based",
            strategy: "passport-local",
            endpoints: {
              login: "POST /api/auth/login",
              logout: "POST /api/auth/logout",
              register: "POST /api/auth/register-company"
            }
          },
          endpoints: {
            "/api": "GET - API overview and endpoint listing",
            "/api/health": "GET - Health check endpoint",
            "/api/dashboard/stats": "GET - Organization dashboard statistics (auth required)",
            "/api/ai-usage": "GET/POST - AI usage logs management (auth required)",
            "/api/alerts": "GET - Security alerts (auth required)",
            "/api/policies": "GET/POST - AI governance policies (auth required)",
            "/api/users": "GET - User management (admin required)",
            "/api/training/modules": "GET/POST - Training modules (auth required)",
            "/api/compliance/reports": "GET/POST - Compliance reports (admin required)",
            "/api/prompt-templates": "GET/POST - Prompt templates (auth required)"
          },
          features: [
            "Multi-tenant SaaS architecture",
            "Role-based access control (super_admin, security_admin, policy_manager, team_manager, standard_employee, auditor)",
            "POPIA and GDPR compliance monitoring",
            "AI tool usage tracking and alerts",
            "Security policy enforcement",
            "Training and compliance reporting",
            "Slack integration for notifications",
            "Chrome extension integration"
          ],
          security: {
            rateLimit: "Applied to all API routes",
            csrf: "CSRF protection on state-changing operations",
            validation: "Input validation using Zod schemas",
            sanitization: "Request sanitization middleware",
            audit: "Comprehensive audit logging"
          }
        },
        links: {
          api: "/api",
          health: "/api/health",
          docs: "/api/docs",
          frontend: process.env.CLIENT_URL || "http://localhost:5173"
        }
      });
    } else {
      // Fallback response for when frontend is not available
      res.json({
        message: "PromptSentinel API Server",
        version: "1.0.0",
        status: "running",
        environment: process.env.NODE_ENV || "development",
        note: "Frontend should be served by Vite middleware or static files",
        api: {
          baseUrl: "/api",
          health: "/api/health",
          docs: "/api"
        }
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
