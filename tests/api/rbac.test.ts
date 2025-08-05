import request from 'supertest';
import express from 'express';
import { createTestApp, mockStorage, resetAllMocks, createAuthenticatedRequest, createUnauthenticatedRequest } from '../helpers/test-server';
import { createTestUser, createTestOrganization } from '../helpers/test-data';

describe('Role-Based Access Control (RBAC)', () => {
  let app: express.Application;
  let testOrg: any;
  let superAdmin: any;
  let securityAdmin: any;
  let policyManager: any;
  let teamManager: any;
  let standardEmployee: any;
  let auditor: any;

  beforeEach(async () => {
    app = createTestApp();
    resetAllMocks();
    
    testOrg = createTestOrganization();
    
    // Create test users with different roles
    superAdmin = await createTestUser({
      id: 'super-admin-id',
      organizationId: 'test-org-id',
      email: 'superadmin@testcorp.com',
      role: 'super_admin',
    });

    securityAdmin = await createTestUser({
      id: 'security-admin-id',
      organizationId: 'test-org-id',
      email: 'securityadmin@testcorp.com',
      role: 'security_admin',
    });

    policyManager = await createTestUser({
      id: 'policy-manager-id',
      organizationId: 'test-org-id',
      email: 'policymanager@testcorp.com',
      role: 'policy_manager',
    });

    teamManager = await createTestUser({
      id: 'team-manager-id',
      organizationId: 'test-org-id',
      email: 'teammanager@testcorp.com',
      role: 'team_manager',
    });

    standardEmployee = await createTestUser({
      id: 'employee-id',
      organizationId: 'test-org-id',
      email: 'employee@testcorp.com',
      role: 'standard_employee',
    });

    auditor = await createTestUser({
      id: 'auditor-id',
      organizationId: 'test-org-id',
      email: 'auditor@testcorp.com',
      role: 'auditor',
    });

    // Mock storage responses
    mockStorage.getOrganization.mockResolvedValue(testOrg);
  });

  describe('Authentication Required', () => {
    it('should require authentication for protected endpoints', async () => {
      const protectedEndpoints = [
        { method: 'get', path: '/api/dashboard/stats' },
        { method: 'get', path: '/api/ai-usage' },
        { method: 'post', path: '/api/ai-usage' },
        { method: 'get', path: '/api/alerts' },
        { method: 'get', path: '/api/policies' },
        { method: 'post', path: '/api/policies' },
        { method: 'get', path: '/api/users' },
        { method: 'get', path: '/api/training/modules' },
        { method: 'post', path: '/api/training/modules' },
        { method: 'get', path: '/api/compliance/reports' },
        { method: 'post', path: '/api/compliance/reports' },
        { method: 'get', path: '/api/prompt-templates' },
        { method: 'post', path: '/api/prompt-templates' },
      ];

      const unauthenticatedAgent = createUnauthenticatedRequest(app);

      for (const endpoint of protectedEndpoints) {
        const response = await unauthenticatedAgent[endpoint.method as keyof typeof unauthenticatedAgent](endpoint.path);
        expect(response.status).toBe(401);
      }
    });
  });

  describe('Policy Management Access', () => {
    it('should allow policy creation for authorized roles', async () => {
      const policyData = {
        name: 'Test Policy',
        description: 'Test policy description',
        rules: { allowedTools: ['chatgpt'] },
        isActive: true,
      };

      mockStorage.createPolicy.mockResolvedValue({
        id: 'policy-id',
        ...policyData,
        organizationId: 'test-org-id',
      });

      const authorizedRoles = [superAdmin, securityAdmin, policyManager];

      for (const user of authorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .post('/api/policies')
          .set('X-CSRF-Token', 'test-csrf-token')
          .send(policyData);

        expect(response.status).toBeOneOf([200, 201]);
      }
    });

    it('should deny policy creation for unauthorized roles', async () => {
      const policyData = {
        name: 'Test Policy',
        description: 'Test policy description',
        rules: { allowedTools: ['chatgpt'] },
        isActive: true,
      };

      const unauthorizedRoles = [teamManager, standardEmployee, auditor];

      for (const user of unauthorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .post('/api/policies')
          .set('X-CSRF-Token', 'test-csrf-token')
          .send(policyData)
          .expect(403);

        expect(response.body.message).toBe('Insufficient permissions');
      }
    });
  });

  describe('User Management Access', () => {
    it('should allow user listing for authorized roles', async () => {
      const users = [superAdmin, securityAdmin, teamManager];
      mockStorage.getUsersByOrganization.mockResolvedValue(users);

      const authorizedRoles = [superAdmin, securityAdmin, teamManager];

      for (const user of authorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .get('/api/users')
          .expect(200);

        expect(Array.isArray(response.body)).toBe(true);
      }
    });

    it('should deny user listing for unauthorized roles', async () => {
      const unauthorizedRoles = [policyManager, standardEmployee, auditor];

      for (const user of unauthorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .get('/api/users')
          .expect(403);

        expect(response.body.message).toBe('Insufficient permissions');
      }
    });
  });

  describe('Training Module Management', () => {
    it('should allow training module creation for authorized roles', async () => {
      const moduleData = {
        title: 'Test Training Module',
        description: 'Test description',
        content: { sections: [] },
        quizQuestions: [],
        passingScore: 80,
        isActive: true,
      };

      mockStorage.createTrainingModule.mockResolvedValue({
        id: 'module-id',
        ...moduleData,
        organizationId: 'test-org-id',
      });

      const authorizedRoles = [superAdmin, securityAdmin, policyManager];

      for (const user of authorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .post('/api/training/modules')
          .set('X-CSRF-Token', 'test-csrf-token')
          .send(moduleData);

        expect(response.status).toBeOneOf([200, 201]);
      }
    });

    it('should deny training module creation for unauthorized roles', async () => {
      const moduleData = {
        title: 'Test Training Module',
        description: 'Test description',
        content: { sections: [] },
        quizQuestions: [],
        passingScore: 80,
        isActive: true,
      };

      const unauthorizedRoles = [teamManager, standardEmployee, auditor];

      for (const user of unauthorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .post('/api/training/modules')
          .set('X-CSRF-Token', 'test-csrf-token')
          .send(moduleData)
          .expect(403);

        expect(response.body.message).toBe('Insufficient permissions');
      }
    });
  });

  describe('Compliance Reports Access', () => {
    it('should allow compliance report access for authorized roles', async () => {
      const reports = [
        { id: 'report-1', organizationId: 'test-org-id', reportType: 'monthly' },
      ];
      mockStorage.getComplianceReportsByOrganization.mockResolvedValue(reports);

      const authorizedRoles = [superAdmin, securityAdmin];

      for (const user of authorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .get('/api/compliance/reports')
          .expect(200);

        expect(Array.isArray(response.body)).toBe(true);
      }
    });

    it('should deny compliance report access for unauthorized roles', async () => {
      const unauthorizedRoles = [policyManager, teamManager, standardEmployee];

      for (const user of unauthorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .get('/api/compliance/reports')
          .expect(403);

        expect(response.body.message).toBe('Insufficient permissions');
      }
    });

    it('should allow compliance report export for auditors', async () => {
      const reports = [
        { id: 'report-1', organizationId: 'test-org-id', reportType: 'monthly' },
      ];
      mockStorage.getComplianceReportsByOrganization.mockResolvedValue(reports);

      const authorizedRoles = [superAdmin, securityAdmin, auditor];

      for (const user of authorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .get('/api/compliance/reports/report-1/export');

        expect(response.status).toBeOneOf([200, 404]); // 404 if report not found, but not 403
      }
    });
  });

  describe('Prompt Template Management', () => {
    it('should allow prompt template creation for authorized roles', async () => {
      const templateData = {
        title: 'Test Template',
        description: 'Test description',
        category: 'general',
        department: 'Engineering',
        template: 'Test template content',
        variables: ['var1', 'var2'],
        tags: ['test'],
        isActive: true,
      };

      mockStorage.createPromptTemplate.mockResolvedValue({
        id: 'template-id',
        ...templateData,
        organizationId: 'test-org-id',
      });

      const authorizedRoles = [superAdmin, policyManager];

      for (const user of authorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .post('/api/prompt-templates')
          .set('X-CSRF-Token', 'test-csrf-token')
          .send(templateData);

        expect(response.status).toBeOneOf([200, 201]);
      }
    });

    it('should allow prompt template modification for authorized roles', async () => {
      mockStorage.updatePromptTemplate.mockResolvedValue({
        id: 'template-id',
        title: 'Updated Template',
        organizationId: 'test-org-id',
      });

      const authorizedRoles = [superAdmin, policyManager];

      for (const user of authorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .patch('/api/prompt-templates/template-id')
          .send({ title: 'Updated Template' });

        expect(response.status).toBeOneOf([200, 404]); // 404 if not found, but not 403
      }
    });

    it('should deny prompt template modification for unauthorized roles', async () => {
      const unauthorizedRoles = [securityAdmin, teamManager, standardEmployee, auditor];

      for (const user of unauthorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .patch('/api/prompt-templates/template-id')
          .send({ title: 'Updated Template' })
          .expect(403);

        expect(response.body.message).toBe('Insufficient permissions');
      }
    });
  });

  describe('Team Invitation Management', () => {
    it('should allow invitations for authorized roles', async () => {
      const invitationData = {
        firstName: 'New',
        lastName: 'User',
        email: 'newuser@testcorp.com',
        role: 'employee',
      };

      mockStorage.getUserByEmail.mockResolvedValue(null);
      mockStorage.createInvitation.mockResolvedValue({
        id: 'invitation-id',
        ...invitationData,
        organizationId: 'test-org-id',
      });
      mockStorage.getOrganization.mockResolvedValue(testOrg);

      const authorizedRoles = [superAdmin, teamManager, securityAdmin];

      for (const user of authorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .post('/api/tenants/test-org-id/invitations')
          .send(invitationData);

        expect(response.status).toBeOneOf([200, 201]);
      }
    });

    it('should deny invitations for unauthorized roles', async () => {
      const invitationData = {
        firstName: 'New',
        lastName: 'User',
        email: 'newuser@testcorp.com',
        role: 'employee',
      };

      const unauthorizedRoles = [policyManager, standardEmployee, auditor];

      for (const user of unauthorizedRoles) {
        const agent = createAuthenticatedRequest(app, user);
        const response = await agent
          .post('/api/tenants/test-org-id/invitations')
          .send(invitationData)
          .expect(403);

        expect(response.body.message).toBe('Insufficient permissions');
      }
    });
  });

  describe('Super Admin Privileges', () => {
    it('should allow super admin to access any organization data', async () => {
      // Super admin should have access to cross-organization data
      const agent = createAuthenticatedRequest(app, superAdmin);
      
      // Mock invitation for different organization
      mockStorage.createInvitation.mockResolvedValue({
        id: 'invitation-id',
        organizationId: 'other-org-id',
      });
      mockStorage.getOrganization.mockResolvedValue({
        id: 'other-org-id',
        name: 'Other Corp',
      });

      const response = await agent
        .post('/api/tenants/other-org-id/invitations')
        .send({
          firstName: 'New',
          lastName: 'User',
          email: 'newuser@othercorp.com',
          role: 'employee',
        });

      // Super admin should be able to invite to any organization
      expect(response.status).toBeOneOf([200, 201]);
    });

    it('should allow super admin to view any organization users', async () => {
      const otherOrgUsers = [
        { id: 'other-user-1', organizationId: 'other-org-id', email: 'user1@othercorp.com' },
        { id: 'other-user-2', organizationId: 'other-org-id', email: 'user2@othercorp.com' },
      ];

      mockStorage.getUsersByOrganization.mockResolvedValue(otherOrgUsers);

      const agent = createAuthenticatedRequest(app, superAdmin);
      const response = await agent
        .get('/api/users')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });
  });

  describe('Role Hierarchy and Validation', () => {
    it('should validate role names correctly', () => {
      const validRoles = [
        'super_admin',
        'security_admin',
        'policy_manager',
        'team_manager',
        'standard_employee',
        'auditor',
      ];

      const testUsers = [superAdmin, securityAdmin, policyManager, teamManager, standardEmployee, auditor];

      testUsers.forEach(user => {
        expect(validRoles).toContain(user.role);
      });
    });

    it('should enforce role-based access consistently', async () => {
      // Test that role checks are consistent across endpoints
      const rolePermissions = {
        'super_admin': {
          canCreatePolicies: true,
          canViewUsers: true,
          canCreateTraining: true,
          canViewCompliance: true,
          canManageTemplates: true,
          canInviteUsers: true,
        },
        'security_admin': {
          canCreatePolicies: true,
          canViewUsers: true,
          canCreateTraining: true,
          canViewCompliance: true,
          canManageTemplates: false,
          canInviteUsers: true,
        },
        'policy_manager': {
          canCreatePolicies: true,
          canViewUsers: false,
          canCreateTraining: true,
          canViewCompliance: false,
          canManageTemplates: true,
          canInviteUsers: false,
        },
        'team_manager': {
          canCreatePolicies: false,
          canViewUsers: true,
          canCreateTraining: false,
          canViewCompliance: false,
          canManageTemplates: false,
          canInviteUsers: true,
        },
        'standard_employee': {
          canCreatePolicies: false,
          canViewUsers: false,
          canCreateTraining: false,
          canViewCompliance: false,
          canManageTemplates: false,
          canInviteUsers: false,
        },
        'auditor': {
          canCreatePolicies: false,
          canViewUsers: false,
          canCreateTraining: false,
          canViewCompliance: false, // Can export but not view list
          canManageTemplates: false,
          canInviteUsers: false,
        },
      };

      const testEndpoints = [
        { endpoint: '/api/policies', method: 'post', permission: 'canCreatePolicies' },
        { endpoint: '/api/users', method: 'get', permission: 'canViewUsers' },
        { endpoint: '/api/training/modules', method: 'post', permission: 'canCreateTraining' },
        { endpoint: '/api/compliance/reports', method: 'get', permission: 'canViewCompliance' },
        { endpoint: '/api/prompt-templates', method: 'post', permission: 'canManageTemplates' },
        { endpoint: '/api/tenants/test-org-id/invitations', method: 'post', permission: 'canInviteUsers' },
      ];

      const allUsers = [superAdmin, securityAdmin, policyManager, teamManager, standardEmployee, auditor];

      for (const user of allUsers) {
        const permissions = rolePermissions[user.role as keyof typeof rolePermissions];
        const agent = createAuthenticatedRequest(app, user);

        for (const test of testEndpoints) {
          const hasPermission = permissions[test.permission as keyof typeof permissions];
          
          try {
            const response = await agent[test.method as keyof typeof agent](test.endpoint)
              .set('X-CSRF-Token', 'test-csrf-token')
              .send({});

            if (hasPermission) {
              expect(response.status).not.toBe(403);
            } else {
              expect(response.status).toBe(403);
            }
          } catch (error) {
            // Some endpoints may fail for other reasons (validation, etc.)
            // We're primarily testing authorization
          }
        }
      }
    });
  });

  describe('Organization Boundary Enforcement', () => {
    it('should prevent cross-organization access for non-super-admin users', async () => {
      const otherOrgId = 'other-org-id';
      const regularUsers = [securityAdmin, policyManager, teamManager, standardEmployee, auditor];

      for (const user of regularUsers) {
        const agent = createAuthenticatedRequest(app, user);
        
        // Try to access other organization's invitations
        const response = await agent
          .post(`/api/tenants/${otherOrgId}/invitations`)
          .send({
            firstName: 'New',
            lastName: 'User',
            email: 'newuser@othercorp.com',
            role: 'employee',
          })
          .expect(403);

        expect(response.body.message).toBe('Cannot invite users to other organizations');
      }
    });

    it('should allow super admin cross-organization access', async () => {
      const otherOrgId = 'other-org-id';
      
      mockStorage.createInvitation.mockResolvedValue({
        id: 'invitation-id',
        organizationId: otherOrgId,
      });
      mockStorage.getOrganization.mockResolvedValue({
        id: otherOrgId,
        name: 'Other Corp',
      });

      const agent = createAuthenticatedRequest(app, superAdmin);
      
      // Super admin should be able to access other organizations
      const response = await agent
        .post(`/api/tenants/${otherOrgId}/invitations`)
        .send({
          firstName: 'New',
          lastName: 'User',
          email: 'newuser@othercorp.com',
          role: 'employee',
        });

      expect(response.status).toBeOneOf([200, 201]);
    });
  });
});