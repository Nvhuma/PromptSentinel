import { 
  organizations, 
  users, 
  policies, 
  aiUsageLogs, 
  alerts, 
  trainingModules, 
  trainingCompletions, 
  complianceReports,
  promptTemplates,
  verificationTokens,
  invitations,
  type User, 
  type InsertUser,
  type Organization,
  type InsertOrganization,
  type Policy,
  type InsertPolicy,
  type AiUsageLog,
  type InsertAiUsageLog,
  type Alert,
  type InsertAlert,
  type TrainingModule,
  type InsertTrainingModule,
  type TrainingCompletion,
  type InsertTrainingCompletion,
  type ComplianceReport,
  type InsertComplianceReport,
  type PromptTemplate,
  type InsertPromptTemplate,
  type VerificationToken,
  type InsertVerificationToken,
  type Invitation,
  type InsertInvitation
} from "@shared/schema";
import { db, pool } from "./db";
import { eq, and, desc, count, sql } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { auditLogger } from "./audit";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  // Auth methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Organization methods
  getOrganization(id: string): Promise<Organization | undefined>;
  getOrganizationByDomain(domain: string): Promise<Organization | undefined>;
  createOrganization(org: InsertOrganization): Promise<Organization>;
  updateOrganization(id: string, updates: Partial<Organization>): Promise<Organization | undefined>;
  
  // Verification Token methods
  createVerificationToken(token: InsertVerificationToken): Promise<VerificationToken>;
  getVerificationToken(token: string): Promise<VerificationToken | undefined>;
  markVerificationTokenUsed(id: string): Promise<boolean>;
  
  // Invitation methods
  createInvitation(invitation: InsertInvitation): Promise<Invitation>;
  getInvitation(token: string): Promise<Invitation | undefined>;
  getInvitationsByOrganization(orgId: string): Promise<Invitation[]>;
  markInvitationAccepted(id: string): Promise<boolean>;
  
  // User management
  getUsersByOrganization(orgId: string): Promise<User[]>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;
  
  // Policy methods
  getPoliciesByOrganization(orgId: string): Promise<Policy[]>;
  createPolicy(policy: InsertPolicy): Promise<Policy>;
  updatePolicy(id: string, updates: Partial<Policy>): Promise<Policy | undefined>;
  
  // AI Usage Logs
  createAiUsageLog(log: InsertAiUsageLog): Promise<AiUsageLog>;
  getAiUsageLogsByOrganization(orgId: string, limit?: number): Promise<AiUsageLog[]>;
  getAiUsageLogsByUser(userId: string, limit?: number): Promise<AiUsageLog[]>;
  
  // Alerts
  createAlert(alert: InsertAlert): Promise<Alert>;
  getAlertsByOrganization(orgId: string, limit?: number): Promise<Alert[]>;
  getUnresolvedAlerts(orgId: string): Promise<Alert[]>;
  resolveAlert(id: string, resolvedBy: string, organizationId: string): Promise<Alert | undefined>;
  
  // Training
  getTrainingModulesByOrganization(orgId: string): Promise<TrainingModule[]>;
  getTrainingModule(id: string, organizationId: string): Promise<TrainingModule | undefined>;
  createTrainingModule(module: InsertTrainingModule): Promise<TrainingModule>;
  createTrainingCompletion(completion: InsertTrainingCompletion): Promise<TrainingCompletion>;
  getTrainingCompletionsByUser(userId: string): Promise<TrainingCompletion[]>;
  
  // Compliance Reports  
  createComplianceReport(report: InsertComplianceReport): Promise<ComplianceReport>;
  getComplianceReportsByOrganization(orgId: string): Promise<ComplianceReport[]>;
  
  // Prompt Templates
  getPromptTemplatesByOrganization(orgId: string): Promise<PromptTemplate[]>;
  getPromptTemplate(id: string): Promise<PromptTemplate | undefined>;
  createPromptTemplate(template: InsertPromptTemplate): Promise<PromptTemplate>;
  updatePromptTemplate(id: string, updates: Partial<PromptTemplate>, organizationId: string): Promise<PromptTemplate | undefined>;
  deletePromptTemplate(id: string, organizationId: string): Promise<boolean>;
  
  // Statistics
  getOrganizationStats(orgId: string): Promise<{
    activeUsers: number;
    aiUsageCount: number;
    violationCount: number;
    trainingCompletion: number;
  }>;
  
  // Session store
  sessionStore: session.Store;
}

export class DatabaseStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({ 
      pool, 
      createTableIfMissing: true 
    });
  }

  // Auth methods
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  // Organization methods
  async getOrganization(id: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, id));
    return org || undefined;
  }

  async getOrganizationByDomain(domain: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.domain, domain));
    return org || undefined;
  }

  async createOrganization(insertOrg: InsertOrganization): Promise<Organization> {
    const [org] = await db
      .insert(organizations)
      .values(insertOrg)
      .returning();
    return org;
  }

  async updateOrganization(id: string, updates: Partial<Organization>): Promise<Organization | undefined> {
    const [org] = await db
      .update(organizations)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(organizations.id, id))
      .returning();
    return org || undefined;
  }

  // Verification Token methods
  async createVerificationToken(insertToken: InsertVerificationToken): Promise<VerificationToken> {
    const [token] = await db
      .insert(verificationTokens)
      .values(insertToken)
      .returning();
    return token;
  }

  async getVerificationToken(token: string): Promise<VerificationToken | undefined> {
    const [verificationToken] = await db
      .select()
      .from(verificationTokens)
      .where(eq(verificationTokens.token, token));
    return verificationToken || undefined;
  }

  async markVerificationTokenUsed(id: string): Promise<boolean> {
    const result = await db
      .update(verificationTokens)
      .set({ used: true })
      .where(eq(verificationTokens.id, id))
      .returning();
    return result.length > 0;
  }

  // Invitation methods
  async createInvitation(insertInvitation: InsertInvitation): Promise<Invitation> {
    const [invitation] = await db
      .insert(invitations)
      .values(insertInvitation)
      .returning();
    return invitation;
  }

  async getInvitation(token: string): Promise<Invitation | undefined> {
    const [invitation] = await db
      .select()
      .from(invitations)
      .where(eq(invitations.token, token));
    return invitation || undefined;
  }

  async getInvitationsByOrganization(orgId: string): Promise<Invitation[]> {
    return await db
      .select()
      .from(invitations)
      .where(eq(invitations.organizationId, orgId))
      .orderBy(desc(invitations.createdAt));
  }

  async markInvitationAccepted(id: string): Promise<boolean> {
    const result = await db
      .update(invitations)
      .set({ acceptedAt: new Date() })
      .where(eq(invitations.id, id))
      .returning();
    return result.length > 0;
  }

  // User management
  async getUsersByOrganization(orgId: string): Promise<User[]> {
    return await db.select().from(users).where(eq(users.organizationId, orgId));
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  // Policy methods
  async getPoliciesByOrganization(orgId: string): Promise<Policy[]> {
    return await db.select().from(policies).where(eq(policies.organizationId, orgId));
  }

  async createPolicy(insertPolicy: InsertPolicy): Promise<Policy> {
    const [policy] = await db
      .insert(policies)
      .values(insertPolicy)
      .returning();
    return policy;
  }

  async updatePolicy(id: string, updates: Partial<Policy>): Promise<Policy | undefined> {
    const [policy] = await db
      .update(policies)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(policies.id, id))
      .returning();
    return policy || undefined;
  }

  // AI Usage Logs
  async createAiUsageLog(insertLog: InsertAiUsageLog): Promise<AiUsageLog> {
    const [log] = await db
      .insert(aiUsageLogs)
      .values(insertLog)
      .returning();
    return log;
  }

  async getAiUsageLogsByOrganization(orgId: string, limit = 100): Promise<AiUsageLog[]> {
    return await db
      .select()
      .from(aiUsageLogs)
      .where(eq(aiUsageLogs.organizationId, orgId))
      .orderBy(desc(aiUsageLogs.timestamp))
      .limit(limit);
  }

  async getAiUsageLogsByUser(userId: string, limit = 100): Promise<AiUsageLog[]> {
    return await db
      .select()
      .from(aiUsageLogs)
      .where(eq(aiUsageLogs.userId, userId))
      .orderBy(desc(aiUsageLogs.timestamp))
      .limit(limit);
  }

  // Alerts
  async createAlert(insertAlert: InsertAlert): Promise<Alert> {
    const [alert] = await db
      .insert(alerts)
      .values(insertAlert)
      .returning();
    return alert;
  }

  async getAlertsByOrganization(orgId: string, limit = 50): Promise<Alert[]> {
    return await db
      .select()
      .from(alerts)
      .where(eq(alerts.organizationId, orgId))
      .orderBy(desc(alerts.createdAt))
      .limit(limit);
  }

  async getUnresolvedAlerts(orgId: string): Promise<Alert[]> {
    return await db
      .select()
      .from(alerts)
      .where(and(
        eq(alerts.organizationId, orgId),
        eq(alerts.isResolved, false)
      ))
      .orderBy(desc(alerts.createdAt));
  }

  async resolveAlert(id: string, resolvedBy: string, organizationId: string): Promise<Alert | undefined> {
    const [alert] = await db
      .update(alerts)
      .set({ 
        isResolved: true, 
        resolvedBy,
        resolvedAt: new Date()
      })
      .where(and(
        eq(alerts.id, id),
        eq(alerts.organizationId, organizationId)
      ))
      .returning();
    return alert || undefined;
  }

  // Training
  async getTrainingModulesByOrganization(orgId: string): Promise<TrainingModule[]> {
    const result = await db.select().from(trainingModules).where(eq(trainingModules.organizationId, orgId));
    auditLogger.logDatabaseQuery(undefined, orgId, 'SELECT training modules by organization', true);
    return result;
  }
  
  async getTrainingModule(id: string, organizationId: string): Promise<TrainingModule | undefined> {
    const [module] = await db
      .select()
      .from(trainingModules)
      .where(and(
        eq(trainingModules.id, id),
        eq(trainingModules.organizationId, organizationId)
      ));
    auditLogger.logDatabaseQuery(undefined, organizationId, `SELECT training module ${id}`, true);
    return module || undefined;
  }

  async createTrainingModule(insertModule: InsertTrainingModule): Promise<TrainingModule> {
    const [module] = await db
      .insert(trainingModules)
      .values(insertModule)
      .returning();
    return module;
  }

  async createTrainingCompletion(insertCompletion: InsertTrainingCompletion): Promise<TrainingCompletion> {
    const [completion] = await db
      .insert(trainingCompletions)
      .values(insertCompletion)
      .returning();
    return completion;
  }

  async getTrainingCompletionsByUser(userId: string): Promise<TrainingCompletion[]> {
    return await db.select().from(trainingCompletions).where(eq(trainingCompletions.userId, userId));
  }

  // Compliance Reports
  async createComplianceReport(insertReport: InsertComplianceReport): Promise<ComplianceReport> {
    const [report] = await db
      .insert(complianceReports)
      .values(insertReport)
      .returning();
    return report;
  }

  async getComplianceReportsByOrganization(orgId: string): Promise<ComplianceReport[]> {
    return await db.select().from(complianceReports).where(eq(complianceReports.organizationId, orgId));
  }

  // Prompt Templates
  async getPromptTemplatesByOrganization(orgId: string): Promise<PromptTemplate[]> {
    return await db.select().from(promptTemplates).where(eq(promptTemplates.organizationId, orgId));
  }

  async getPromptTemplate(id: string): Promise<PromptTemplate | undefined> {
    const [template] = await db.select().from(promptTemplates).where(eq(promptTemplates.id, id));
    return template || undefined;
  }

  async createPromptTemplate(insertTemplate: InsertPromptTemplate): Promise<PromptTemplate> {
    const [template] = await db
      .insert(promptTemplates)
      .values(insertTemplate)
      .returning();
    return template;
  }

  async updatePromptTemplate(id: string, updates: Partial<PromptTemplate>, organizationId: string): Promise<PromptTemplate | undefined> {
    const [template] = await db
      .update(promptTemplates)
      .set(updates)
      .where(and(
        eq(promptTemplates.id, id),
        eq(promptTemplates.organizationId, organizationId)
      ))
      .returning();
    return template || undefined;
  }

  async deletePromptTemplate(id: string, organizationId: string): Promise<boolean> {
    const result = await db
      .delete(promptTemplates)
      .where(and(
        eq(promptTemplates.id, id),
        eq(promptTemplates.organizationId, organizationId)
      ))
      .returning();
    return result.length > 0;
  }

  // Statistics
  async getOrganizationStats(orgId: string): Promise<{
    activeUsers: number;
    aiUsageCount: number;
    violationCount: number;
    trainingCompletion: number;
  }> {
    const [activeUsersResult] = await db
      .select({ count: count() })
      .from(users)
      .where(and(eq(users.organizationId, orgId), eq(users.isActive, true)));

    const [aiUsageResult] = await db
      .select({ count: count() })
      .from(aiUsageLogs)
      .where(eq(aiUsageLogs.organizationId, orgId));

    const [violationsResult] = await db
      .select({ count: count() })
      .from(alerts)
      .where(and(eq(alerts.organizationId, orgId), eq(alerts.isResolved, false)));

    const [totalUsersResult] = await db
      .select({ count: count() })
      .from(users)
      .where(eq(users.organizationId, orgId));

    const [completedTrainingResult] = await db
      .select({ count: count() })
      .from(trainingCompletions)
      .innerJoin(users, eq(trainingCompletions.userId, users.id))
      .where(and(eq(users.organizationId, orgId), eq(trainingCompletions.passed, true)));

    const trainingCompletion = totalUsersResult.count > 0 
      ? Math.round((completedTrainingResult.count / totalUsersResult.count) * 100)
      : 0;

    return {
      activeUsers: activeUsersResult.count,
      aiUsageCount: aiUsageResult.count,
      violationCount: violationsResult.count,
      trainingCompletion,
    };
  }
}

export const storage = new DatabaseStorage();
