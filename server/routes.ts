import type { Express } from "express";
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
  apiRateLimit, 
  sanitizeInput, 
  csrfProtection, 
  generateCSRFToken,
  requireRole,
  validateOrganizationAccess,
  validateInput,
  validateContent,
  validateEmailSchema,
  validateNameSchema,
  validatePasswordSchema
} from "./middleware";
import { auditMiddleware } from "./audit";

export function registerRoutes(app: Express): Server {
  // Apply security middleware
  app.use(securityMiddleware);
  app.use(sanitizeInput);
  app.use(validateContent);
  app.use(auditMiddleware);
  
  // Apply rate limiting to all API routes
  app.use('/api', apiRateLimit);
  app.use('/api/login', authRateLimit);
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

  // Email verification endpoint
  app.post("/api/auth/verify-email/:token", verifyEmailToken);

  // DNS verification instructions
  app.get("/api/auth/verification-instructions", getVerificationInstructions);

  // DNS verification check
  app.post("/api/auth/verify-dns", validateInput(z.object({
    organizationId: z.string(),
    domain: z.string()
  })), verifyDNS);
  
  // Apply CSRF protection after public endpoints
  app.use(generateCSRFToken);
  
  // Setup authentication routes
  setupAuth(app);

  // Dashboard statistics
  app.get("/api/dashboard/stats", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const stats = await storage.getOrganizationStats(req.user!.organizationId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ message: "Failed to fetch dashboard statistics" });
    }
  });

  // AI Usage Logs
  app.post("/api/ai-usage", csrfProtection, validateInput(insertAiUsageLogSchema.omit({ userId: true, organizationId: true })), async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const validatedData = {
        ...req.body,
        userId: req.user!.id,
        organizationId: req.user!.organizationId
      };
      
      const log = await storage.createAiUsageLog(validatedData);
      
      // Check for violations and create alerts if needed
      if (log.hasPiiData) {
        await storage.createAlert({
          organizationId: req.user!.organizationId,
          userId: req.user!.id,
          title: "PII Data Detected",
          description: `User ${req.user!.email} accessed ${log.aiTool} with potentially sensitive data`,
          severity: "high",
          violationType: "pii_detected",
          aiTool: log.aiTool,
          metadata: { 
            logId: log.id, 
            piiDetails: log.piiDetails,
            url: log.url,
            piiTypes: Array.isArray(log.piiDetails) ? log.piiDetails.map((p: any) => p.type) : []
          }
        });
      }
      
      res.status(201).json(log);
    } catch (error) {
      console.error("Error creating AI usage log:", error);
      res.status(400).json({ message: "Invalid request data" });
    }
  });

  app.get("/api/ai-usage", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const logs = await storage.getAiUsageLogsByOrganization(req.user!.organizationId);
      res.json(logs);
    } catch (error) {
      console.error("Error fetching AI usage logs:", error);
      res.status(500).json({ message: "Failed to fetch AI usage logs" });
    }
  });

  // Alerts
  app.get("/api/alerts", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const alerts = await storage.getAlertsByOrganization(req.user!.organizationId);
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching alerts:", error);
      res.status(500).json({ message: "Failed to fetch alerts" });
    }
  });

  app.get("/api/alerts/unresolved", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const alerts = await storage.getUnresolvedAlerts(req.user!.organizationId);
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching unresolved alerts:", error);
      res.status(500).json({ message: "Failed to fetch unresolved alerts" });
    }
  });

  app.post("/api/alerts/:id/resolve", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const alert = await storage.resolveAlert(req.params.id, req.user!.id, req.user!.organizationId);
      if (!alert) {
        return res.status(404).json({ message: "Alert not found or access denied" });
      }
      res.json(alert);
    } catch (error) {
      console.error("Error resolving alert:", error);
      res.status(500).json({ message: "Failed to resolve alert" });
    }
  });

  // Policies
  app.get("/api/policies", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const policies = await storage.getPoliciesByOrganization(req.user!.organizationId);
      res.json(policies);
    } catch (error) {
      console.error("Error fetching policies:", error);
      res.status(500).json({ message: "Failed to fetch policies" });
    }
  });

  app.post("/api/policies", csrfProtection, requireRole(['super_admin', 'security_admin', 'policy_manager']), validateInput(insertPolicySchema.omit({ organizationId: true, createdBy: true })), async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const validatedData = insertPolicySchema.parse({
        ...req.body,
        organizationId: req.user!.organizationId,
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
  app.get("/api/users", requireRole(['super_admin', 'security_admin', 'team_manager']), async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const users = await storage.getUsersByOrganization(req.user!.organizationId);
      // Remove passwords from response
      const safeUsers = users.map(({ password, ...user }) => user);
      res.json(safeUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Training modules
  app.get("/api/training/modules", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const modules = await storage.getTrainingModulesByOrganization(req.user!.organizationId);
      res.json(modules);
    } catch (error) {
      console.error("Error fetching training modules:", error);
      res.status(500).json({ message: "Failed to fetch training modules" });
    }
  });

  app.post("/api/training/modules", csrfProtection, requireRole(['super_admin', 'security_admin', 'policy_manager']), validateInput(insertTrainingModuleSchema.omit({ organizationId: true })), async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const validatedData = insertTrainingModuleSchema.parse({
        ...req.body,
        organizationId: req.user!.organizationId
      });
      
      const module = await storage.createTrainingModule(validatedData);
      res.status(201).json(module);
    } catch (error) {
      console.error("Error creating training module:", error);
      res.status(400).json({ message: "Invalid request data" });
    }
  });

  app.post("/api/training/complete", csrfProtection, validateInput(insertTrainingCompletionSchema.omit({ userId: true })), async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const validatedData = {
        ...req.body,
        userId: req.user!.id
      };
      
      const completion = await storage.createTrainingCompletion(validatedData);
      res.status(201).json(completion);
    } catch (error) {
      console.error("Error recording training completion:", error);
      res.status(400).json({ message: "Invalid request data" });
    }
  });

  app.get("/api/training/completions", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const completions = await storage.getTrainingCompletionsByUser(req.user!.id);
      res.json(completions);
    } catch (error) {
      console.error("Error fetching training completions:", error);
      res.status(500).json({ message: "Failed to fetch training completions" });
    }
  });

  // Compliance reports
  app.get("/api/compliance/reports", requireRole(['super_admin', 'security_admin']), async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const reports = await storage.getComplianceReportsByOrganization(req.user!.organizationId);
      res.json(reports);
    } catch (error) {
      console.error("Error fetching compliance reports:", error);
      res.status(500).json({ message: "Failed to fetch compliance reports" });
    }
  });

  app.post("/api/compliance/reports", csrfProtection, requireRole(['super_admin', 'security_admin']), validateInput(insertComplianceReportSchema.omit({ organizationId: true, generatedBy: true })), async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const validatedData = insertComplianceReportSchema.parse({
        ...req.body,
        organizationId: req.user!.organizationId,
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
  app.get("/api/prompt-templates", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const templates = await storage.getPromptTemplatesByOrganization(req.user!.organizationId);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching prompt templates:", error);
      res.status(500).json({ message: "Failed to fetch prompt templates" });
    }
  });

  app.post("/api/prompt-templates", csrfProtection, requireRole(['super_admin', 'policy_manager']), validateInput(insertPromptTemplateSchema.omit({ organizationId: true, createdBy: true })), async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const validatedData = insertPromptTemplateSchema.parse({
        ...req.body,
        organizationId: req.user!.organizationId,
        createdBy: req.user!.id
      });
      
      const template = await storage.createPromptTemplate(validatedData);
      res.status(201).json(template);
    } catch (error) {
      console.error("Error creating prompt template:", error);
      res.status(400).json({ message: "Invalid request data" });
    }
  });

  app.patch("/api/prompt-templates/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    if (!['super_admin', 'policy_manager'].includes(req.user!.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

    try {
      const template = await storage.updatePromptTemplate(req.params.id, req.body, req.user!.organizationId);
      if (!template) {
        return res.status(404).json({ message: "Template not found or access denied" });
      }
      res.json(template);
    } catch (error) {
      console.error("Error updating prompt template:", error);
      res.status(500).json({ message: "Failed to update template" });
    }
  });

  app.delete("/api/prompt-templates/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    if (!['super_admin', 'policy_manager'].includes(req.user!.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

    try {
      const deleted = await storage.deletePromptTemplate(req.params.id, req.user!.organizationId);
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
  app.get("/api/training/modules/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const module = await storage.getTrainingModule(req.params.id, req.user!.organizationId);
      
      if (!module) {
        return res.status(404).json({ message: "Module not found or access denied" });
      }
      
      res.json(module);
    } catch (error) {
      console.error("Error fetching training module:", error);
      res.status(500).json({ message: "Failed to fetch training module" });
    }
  });

  // PDF Export for compliance reports
  app.get("/api/compliance/reports/:id/export", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    if (!['super_admin', 'security_admin', 'auditor'].includes(req.user!.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

    try {
      const reports = await storage.getComplianceReportsByOrganization(req.user!.organizationId);
      const report = reports.find(r => r.id === req.params.id);
      
      if (!report) {
        return res.status(404).json({ message: "Report not found" });
      }
      
      // For now, return the report data - frontend will handle PDF generation
      res.json({ report, organization: await storage.getOrganization(req.user!.organizationId) });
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

  // Tenant Registration
  app.post("/api/tenants/signup", validateInput(z.object({
    orgName: validateNameSchema,
    domain: z.string().min(3).max(100).regex(/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/),
    industry: z.string().min(1).max(100),
    size: z.enum(['1-10', '10-50', '50-200', '200-1000', '1000+']),
    adminFirstName: validateNameSchema,
    adminLastName: validateNameSchema,
    adminEmail: validateEmailSchema,
    adminPassword: validatePasswordSchema,
    termsAccepted: z.boolean().refine(val => val === true, 'Terms must be accepted')
  })), async (req, res) => {
    try {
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

      // Validate required fields
      if (!orgName || !domain || !industry || !size || !adminEmail || !adminPassword || !termsAccepted) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Check if admin email matches organization domain
      const emailDomain = adminEmail.split('@')[1];
      if (emailDomain !== domain) {
        return res.status(400).json({ message: "Admin email must match organization domain" });
      }

      // Check if organization already exists
      const existingOrg = await storage.getOrganizationByDomain(domain);
      if (existingOrg) {
        return res.status(400).json({ message: "Organization with this domain already exists" });
      }

      // Check if user already exists
      const existingUser = await storage.getUserByEmail(adminEmail);
      if (existingUser) {
        return res.status(400).json({ message: "User with this email already exists" });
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
      
      // In development, also log the verification URL for easy testing
      console.log('🔗 Verification URL for testing:', verificationUrl);

      res.status(201).json({ 
        message: "Organization created successfully. Please check your email to verify your domain.",
        organizationId: org.id
      });
    } catch (error) {
      console.error("Error in tenant signup:", error);
      res.status(500).json({ message: "Failed to create organization" });
    }
  });

  // Domain Verification
  app.get("/api/tenants/verify", async (req, res) => {
    try {
      const { token } = req.query;
      
      if (!token || typeof token !== 'string') {
        return res.status(400).json({ message: "Invalid verification token" });
      }

      // Get verification token
      const verificationToken = await storage.getVerificationToken(token);
      if (!verificationToken) {
        return res.status(404).json({ message: "Verification token not found" });
      }

      // Check if token is already used
      if (verificationToken.used) {
        return res.status(400).json({ message: "Verification token already used" });
      }

      // Check if token is expired
      if (new Date() > verificationToken.expiresAt) {
        return res.status(400).json({ message: "Verification token expired" });
      }

      // Update organization status to active
      await storage.updateOrganization(verificationToken.organizationId, {
        status: "active"
      });

      // Mark token as used
      await storage.markVerificationTokenUsed(verificationToken.id);

      res.json({ message: "Domain verified successfully. You can now log in." });
    } catch (error) {
      console.error("Error in domain verification:", error);
      res.status(500).json({ message: "Failed to verify domain" });
    }
  });

  // Create Invitation
  app.post("/api/tenants/:orgId/invitations", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    // Check if user has permission (super_admin or team_manager)
    if (!['super_admin', 'team_manager', 'security_admin'].includes(req.user!.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

    // Check if user belongs to the organization
    if (req.user!.organizationId !== req.params.orgId && req.user!.role !== 'super_admin') {
      return res.status(403).json({ message: "Cannot invite users to other organizations" });
    }

    try {
      const { firstName, lastName, email, role } = req.body;

      // Validate role and map to proper enum values
      const roleMapping: { [key: string]: "standard_employee" | "team_manager" } = {
        'employee': 'standard_employee',
        'manager': 'team_manager'
      };
      
      if (!['employee', 'manager'].includes(role)) {
        return res.status(400).json({ message: "Invalid role. Must be 'employee' or 'manager'" });
      }
      
      const mappedRole = roleMapping[role as keyof typeof roleMapping];

      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ message: "User with this email already exists" });
      }

      // Generate invitation token
      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 day expiry

      const invitation = await storage.createInvitation({
        organizationId: req.params.orgId,
        email,
        firstName,
        lastName,
        role: mappedRole,
        token,
        invitedBy: req.user!.id,
        expiresAt
      });

      // Get organization details
      const org = await storage.getOrganization(req.params.orgId);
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

  // Get Invitations
  app.get("/api/tenants/:orgId/invitations", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    // Check if user has permission
    if (!['super_admin', 'team_manager', 'security_admin'].includes(req.user!.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

    // Check if user belongs to the organization
    if (req.user!.organizationId !== req.params.orgId && req.user!.role !== 'super_admin') {
      return res.status(403).json({ message: "Cannot view invitations for other organizations" });
    }

    try {
      const invitations = await storage.getInvitationsByOrganization(req.params.orgId);
      res.json(invitations);
    } catch (error) {
      console.error("Error fetching invitations:", error);
      res.status(500).json({ message: "Failed to fetch invitations" });
    }
  });

  // Accept Invitation
  app.post("/api/invitations/:token/accept", async (req, res) => {
    try {
      const { token } = req.params;
      const { password } = req.body;

      if (!password) {
        return res.status(400).json({ message: "Password is required" });
      }

      // Get invitation
      const invitation = await storage.getInvitation(token);
      if (!invitation) {
        return res.status(404).json({ message: "Invitation not found" });
      }

      // Check if invitation is already accepted
      if (invitation.acceptedAt) {
        return res.status(400).json({ message: "Invitation already accepted" });
      }

      // Check if invitation is expired
      if (new Date() > invitation.expiresAt) {
        return res.status(400).json({ message: "Invitation expired" });
      }

      // Create user account
      const user = await storage.createUser({
        username: invitation.email,
        email: invitation.email,
        password: await hashPassword(password),
        firstName: invitation.firstName,
        lastName: invitation.lastName,
        role: invitation.role,
        organizationId: invitation.organizationId,
        department: "",
        isActive: true
      });

      // Mark invitation as accepted
      await storage.markInvitationAccepted(invitation.id);

      res.status(201).json({ 
        message: "Account created successfully. You can now log in.",
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role
        }
      });
    } catch (error) {
      console.error("Error accepting invitation:", error);
      res.status(500).json({ message: "Failed to accept invitation" });
    }
  });

  // Get Invitation Details (for displaying in UI)
  app.get("/api/invitations/:token", async (req, res) => {
    try {
      const { token } = req.params;

      const invitation = await storage.getInvitation(token);
      if (!invitation) {
        return res.status(404).json({ message: "Invitation not found" });
      }

      // Get organization details
      const org = await storage.getOrganization(invitation.organizationId);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }

      // Don't send invitation if already accepted
      if (invitation.acceptedAt) {
        return res.status(400).json({ message: "Invitation already accepted" });
      }

      // Check if expired
      if (new Date() > invitation.expiresAt) {
        return res.status(400).json({ message: "Invitation expired" });
      }

      res.json({
        email: invitation.email,
        firstName: invitation.firstName,
        lastName: invitation.lastName,
        role: invitation.role,
        organizationName: org.name,
        expiresAt: invitation.expiresAt
      });
    } catch (error) {
      console.error("Error fetching invitation:", error);
      res.status(500).json({ message: "Failed to fetch invitation details" });
    }
  });

  // User Invitation Endpoints
  app.post("/api/users/invite", 
    csrfProtection, 
    requireRole(['super_admin', 'security_admin', 'team_manager']),
    validateInput(inviteUserSchema),
    sendInvitation
  );

  app.get("/api/invitations/validate/:token", validateInvitation);

  app.post("/api/invitations/accept/:token",
    validateInput(acceptInvitationSchema),
    acceptInvitation
  );

  const httpServer = createServer(app);
  return httpServer;
}
