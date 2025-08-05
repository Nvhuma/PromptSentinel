import { db } from "./db";
import { sql } from "drizzle-orm";

export interface AuditLog {
  userId?: string;
  organizationId?: string;
  action: string;
  resource: string;
  resourceId?: string;
  details?: any;
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
  success: boolean;
  errorMessage?: string;
}

export class AuditLogger {
  private static instance: AuditLogger;
  private logs: AuditLog[] = [];
  private readonly MAX_LOGS = 1000;

  private constructor() {
    // Periodically flush logs to database
    setInterval(() => {
      this.flushLogs();
    }, 30000); // Every 30 seconds
  }

  public static getInstance(): AuditLogger {
    if (!AuditLogger.instance) {
      AuditLogger.instance = new AuditLogger();
    }
    return AuditLogger.instance;
  }

  public log(auditLog: AuditLog): void {
    this.logs.push(auditLog);
    
    // Immediately flush if we're at capacity
    if (this.logs.length >= this.MAX_LOGS) {
      this.flushLogs();
    }

    // Log security events immediately to console
    if (this.isSecurityEvent(auditLog)) {
      console.warn('SECURITY EVENT:', JSON.stringify(auditLog, null, 2));
    }
  }

  private isSecurityEvent(auditLog: AuditLog): boolean {
    const securityActions = [
      'unauthorized_access_attempt',
      'cross_tenant_access_blocked',
      'sql_injection_detected',
      'xss_attempt_blocked',
      'csrf_token_mismatch',
      'rate_limit_exceeded',
      'suspicious_activity'
    ];
    
    return securityActions.includes(auditLog.action) || !auditLog.success;
  }

  private async flushLogs(): Promise<void> {
    if (this.logs.length === 0) return;

    const logsToFlush = [...this.logs];
    this.logs = [];

    try {
      // In a real implementation, you would insert these into an audit_logs table
      // For now, we'll just log them to console and file
      for (const log of logsToFlush) {
        console.log('AUDIT:', JSON.stringify(log));
      }
    } catch (error) {
      console.error('Failed to flush audit logs:', error);
      // Put logs back if flush failed
      this.logs.unshift(...logsToFlush);
    }
  }

  // Audit specific database operations
  public logDatabaseQuery(
    userId: string | undefined,
    organizationId: string | undefined,
    query: string,
    success: boolean,
    errorMessage?: string
  ): void {
    this.log({
      userId,
      organizationId,
      action: 'database_query',
      resource: 'database',
      details: { 
        query: query.substring(0, 200) + (query.length > 200 ? '...' : ''),
        queryType: this.getQueryType(query)
      },
      timestamp: new Date(),
      success,
      errorMessage
    });
  }

  public logCrossTenantAttempt(
    userId: string,
    userOrganizationId: string,
    attemptedOrganizationId: string,
    resource: string,
    resourceId?: string
  ): void {
    this.log({
      userId,
      organizationId: userOrganizationId,
      action: 'cross_tenant_access_blocked',
      resource,
      resourceId,
      details: {
        attemptedOrganizationId,
        userOrganizationId
      },
      timestamp: new Date(),
      success: false,
      errorMessage: 'Cross-tenant access attempt blocked'
    });
  }

  public logAuthenticationEvent(
    userId: string | undefined,
    action: string,
    success: boolean,
    ipAddress?: string,
    userAgent?: string,
    errorMessage?: string
  ): void {
    this.log({
      userId,
      organizationId: undefined,
      action,
      resource: 'authentication',
      details: { ipAddress, userAgent },
      ipAddress,
      userAgent,
      timestamp: new Date(),
      success,
      errorMessage
    });
  }

  private getQueryType(query: string): string {
    const upperQuery = query.trim().toUpperCase();
    if (upperQuery.startsWith('SELECT')) return 'SELECT';
    if (upperQuery.startsWith('INSERT')) return 'INSERT';
    if (upperQuery.startsWith('UPDATE')) return 'UPDATE';
    if (upperQuery.startsWith('DELETE')) return 'DELETE';
    return 'OTHER';
  }
}

export const auditLogger = AuditLogger.getInstance();

// Middleware to audit API requests
export const auditMiddleware = (req: any, res: any, next: any) => {
  const originalSend = res.send;
  
  res.send = function(body: any) {
    const success = res.statusCode < 400;
    
    auditLogger.log({
      userId: req.user?.id,
      organizationId: req.user?.organizationId,
      action: `${req.method}_${req.path}`,
      resource: 'api_endpoint',
      details: {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        requestBody: req.method !== 'GET' ? req.body : undefined
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      timestamp: new Date(),
      success,
      errorMessage: !success ? body?.message : undefined
    });

    return originalSend.call(this, body);
  };

  next();
};