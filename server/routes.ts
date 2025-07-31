import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { 
  insertPolicySchema,
  insertAiUsageLogSchema, 
  insertAlertSchema,
  insertTrainingModuleSchema,
  insertTrainingCompletionSchema,
  insertComplianceReportSchema
} from "@shared/schema";

export function registerRoutes(app: Express): Server {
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
  app.post("/api/ai-usage", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const validatedData = insertAiUsageLogSchema.parse({
        ...req.body,
        userId: req.user!.id,
        organizationId: req.user!.organizationId
      });
      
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
          metadata: { logId: log.id, piiDetails: log.piiDetails }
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
      const alert = await storage.resolveAlert(req.params.id, req.user!.id);
      if (!alert) {
        return res.status(404).json({ message: "Alert not found" });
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

  app.post("/api/policies", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    if (!['super_admin', 'security_admin', 'policy_manager'].includes(req.user!.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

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
  app.get("/api/users", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    if (!['super_admin', 'security_admin', 'team_manager'].includes(req.user!.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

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

  app.post("/api/training/modules", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    if (!['super_admin', 'security_admin', 'policy_manager'].includes(req.user!.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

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

  app.post("/api/training/complete", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const validatedData = insertTrainingCompletionSchema.parse({
        ...req.body,
        userId: req.user!.id
      });
      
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
  app.get("/api/compliance/reports", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    if (!['super_admin', 'security_admin'].includes(req.user!.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

    try {
      const reports = await storage.getComplianceReportsByOrganization(req.user!.organizationId);
      res.json(reports);
    } catch (error) {
      console.error("Error fetching compliance reports:", error);
      res.status(500).json({ message: "Failed to fetch compliance reports" });
    }
  });

  app.post("/api/compliance/reports", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    if (!['super_admin', 'security_admin'].includes(req.user!.role)) {
      return res.status(403).json({ message: "Insufficient permissions" });
    }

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

  const httpServer = createServer(app);
  return httpServer;
}
