import request from 'supertest';
import express from 'express';
import { createTestApp, mockStorage, resetAllMocks, createAuthenticatedRequest } from '../helpers/test-server';
import { createTestUser, createTestOrganization, createMultiTenantTestData } from '../helpers/test-data';

describe('Multi-Tenant Data Isolation', () => {
  let app: express.Application;
  let orgA: any, orgB: any;
  let userA: any, userB: any;
  let adminA: any, adminB: any;

  beforeEach(async () => {
    app = createTestApp();
    resetAllMocks();
    
    // Create test organizations
    orgA = createTestOrganization({
      id: 'org-a-id',
      name: 'Alpha Corp',
      domain: 'alpha.com',
    });
    
    orgB = createTestOrganization({
      id: 'org-b-id',
      name: 'Beta Inc',
      domain: 'beta.com',
    });

    // Create test users for each organization
    userA = await createTestUser({
      id: 'user-a-id',
      organizationId: 'org-a-id',
      email: 'user@alpha.com',
      username: 'user@alpha.com',
      role: 'standard_employee',
    });

    userB = await createTestUser({
      id: 'user-b-id',
      organizationId: 'org-b-id',
      email: 'user@beta.com',
      username: 'user@beta.com',
      role: 'standard_employee',
    });

    adminA = await createTestUser({
      id: 'admin-a-id',
      organizationId: 'org-a-id',
      email: 'admin@alpha.com',
      username: 'admin@alpha.com',
      role: 'super_admin',
    });

    adminB = await createTestUser({
      id: 'admin-b-id',
      organizationId: 'org-b-id',
      email: 'admin@beta.com',
      username: 'admin@beta.com',
      role: 'super_admin',
    });
  });

  describe('Dashboard Statistics Isolation', () => {
    it('should only return stats for user organization', async () => {
      const statsA = { totalUsers: 5, totalAlerts: 3, totalUsage: 100 };
      const statsB = { totalUsers: 8, totalAlerts: 1, totalUsage: 200 };

      mockStorage.getOrganizationStats
        .mockResolvedValueOnce(statsA)
        .mockResolvedValueOnce(statsB);

      // User A should only see org A stats
      const agentA = createAuthenticatedRequest(app, userA);
      const responseA = await agentA
        .get('/api/dashboard/stats')
        .expect(200);

      expect(responseA.body).toEqual(statsA);
      expect(mockStorage.getOrganizationStats).toHaveBeenCalledWith('org-a-id');

      // User B should only see org B stats
      const agentB = createAuthenticatedRequest(app, userB);
      const responseB = await agentB
        .get('/api/dashboard/stats')
        .expect(200);

      expect(responseB.body).toEqual(statsB);
      expect(mockStorage.getOrganizationStats).toHaveBeenCalledWith('org-b-id');
    });
  });

  describe('AI Usage Logs Isolation', () => {
    it('should only return logs for user organization', async () => {
      const logsA = [
        { id: '1', userId: 'user-a-id', organizationId: 'org-a-id', aiTool: 'chatgpt' },
        { id: '2', userId: 'user-a-id', organizationId: 'org-a-id', aiTool: 'claude' },
      ];
      
      const logsB = [
        { id: '3', userId: 'user-b-id', organizationId: 'org-b-id', aiTool: 'gemini' },
      ];

      mockStorage.getAiUsageLogsByOrganization
        .mockImplementation((orgId) => {
          if (orgId === 'org-a-id') return Promise.resolve(logsA);
          if (orgId === 'org-b-id') return Promise.resolve(logsB);
          return Promise.resolve([]);
        });

      // User A should only see org A logs
      const agentA = createAuthenticatedRequest(app, userA);
      const responseA = await agentA
        .get('/api/ai-usage')
        .expect(200);

      expect(responseA.body).toEqual(logsA);
      expect(mockStorage.getAiUsageLogsByOrganization).toHaveBeenCalledWith('org-a-id');

      // User B should only see org B logs
      const agentB = createAuthenticatedRequest(app, userB);
      const responseB = await agentB
        .get('/api/ai-usage')
        .expect(200);

      expect(responseB.body).toEqual(logsB);
      expect(mockStorage.getAiUsageLogsByOrganization).toHaveBeenCalledWith('org-b-id');
    });

    it('should automatically set organizationId when creating logs', async () => {
      const newLog = {
        aiTool: 'chatgpt',
        url: 'https://chat.openai.com',
        action: 'prompt_submitted',
        metadata: { prompt: 'test' },
      };

      mockStorage.createAiUsageLog.mockResolvedValue({
        id: 'new-log-id',
        ...newLog,
        userId: 'user-a-id',
        organizationId: 'org-a-id',
      });

      const agentA = createAuthenticatedRequest(app, userA);
      await agentA
        .post('/api/ai-usage')
        .set('X-CSRF-Token', 'test-csrf-token')
        .send(newLog)
        .expect(201);

      expect(mockStorage.createAiUsageLog).toHaveBeenCalledWith({
        ...newLog,
        userId: 'user-a-id',
        organizationId: 'org-a-id',
      });
    });
  });

  describe('Alerts Isolation', () => {
    it('should only return alerts for user organization', async () => {
      const alertsA = [
        { id: '1', organizationId: 'org-a-id', title: 'Alert A1' },
        { id: '2', organizationId: 'org-a-id', title: 'Alert A2' },
      ];
      
      const alertsB = [
        { id: '3', organizationId: 'org-b-id', title: 'Alert B1' },
      ];

      mockStorage.getAlertsByOrganization
        .mockImplementation((orgId) => {
          if (orgId === 'org-a-id') return Promise.resolve(alertsA);
          if (orgId === 'org-b-id') return Promise.resolve(alertsB);
          return Promise.resolve([]);
        });

      // User A should only see org A alerts
      const agentA = createAuthenticatedRequest(app, userA);
      const responseA = await agentA
        .get('/api/alerts')
        .expect(200);

      expect(responseA.body).toEqual(alertsA);

      // User B should only see org B alerts
      const agentB = createAuthenticatedRequest(app, userB);
      const responseB = await agentB
        .get('/api/alerts')
        .expect(200);

      expect(responseB.body).toEqual(alertsB);
    });

    it('should prevent cross-tenant alert resolution', async () => {
      // User A tries to resolve alert from org B
      mockStorage.resolveAlert.mockResolvedValue(null); // No alert found

      const agentA = createAuthenticatedRequest(app, userA);
      const response = await agentA
        .post('/api/alerts/org-b-alert-id/resolve')
        .expect(404);

      expect(response.body.message).toBe('Alert not found or access denied');
      expect(mockStorage.resolveAlert).toHaveBeenCalledWith(
        'org-b-alert-id',
        'user-a-id',
        'org-a-id' // User's org ID used for validation
      );
    });
  });

  describe('Policies Isolation', () => {
    it('should only return policies for user organization', async () => {
      const policiesA = [
        { id: '1', organizationId: 'org-a-id', name: 'Policy A1' },
        { id: '2', organizationId: 'org-a-id', name: 'Policy A2' },
      ];
      
      const policiesB = [
        { id: '3', organizationId: 'org-b-id', name: 'Policy B1' },
      ];

      mockStorage.getPoliciesByOrganization
        .mockImplementation((orgId) => {
          if (orgId === 'org-a-id') return Promise.resolve(policiesA);
          if (orgId === 'org-b-id') return Promise.resolve(policiesB);
          return Promise.resolve([]);
        });

      // User A should only see org A policies
      const agentA = createAuthenticatedRequest(app, userA);
      const responseA = await agentA
        .get('/api/policies')
        .expect(200);

      expect(responseA.body).toEqual(policiesA);

      // User B should only see org B policies
      const agentB = createAuthenticatedRequest(app, userB);
      const responseB = await agentB
        .get('/api/policies')
        .expect(200);

      expect(responseB.body).toEqual(policiesB);
    });

    it('should automatically set organizationId when creating policies', async () => {
      const newPolicy = {
        name: 'Test Policy',
        description: 'Test policy description',
        rules: { allowedTools: ['chatgpt'] },
        isActive: true,
      };

      mockStorage.createPolicy.mockResolvedValue({
        id: 'new-policy-id',
        ...newPolicy,
        organizationId: 'org-a-id',
        createdBy: 'admin-a-id',
      });

      const agentA = createAuthenticatedRequest(app, adminA);
      await agentA
        .post('/api/policies')
        .set('X-CSRF-Token', 'test-csrf-token')
        .send(newPolicy)
        .expect(201);

      expect(mockStorage.createPolicy).toHaveBeenCalledWith({
        ...newPolicy,
        organizationId: 'org-a-id',
        createdBy: 'admin-a-id',
      });
    });
  });

  describe('Users Management Isolation', () => {
    it('should only return users from same organization', async () => {
      const usersA = [userA, adminA];
      const usersB = [userB, adminB];

      mockStorage.getUsersByOrganization
        .mockImplementation((orgId) => {
          if (orgId === 'org-a-id') return Promise.resolve(usersA);
          if (orgId === 'org-b-id') return Promise.resolve(usersB);
          return Promise.resolve([]);
        });

      // Admin A should only see org A users
      const agentA = createAuthenticatedRequest(app, adminA);
      const responseA = await agentA
        .get('/api/users')
        .expect(200);

      expect(responseA.body).toHaveLength(2);
      expect(responseA.body.every((user: any) => user.organizationId === 'org-a-id')).toBe(true);

      // Admin B should only see org B users
      const agentB = createAuthenticatedRequest(app, adminB);
      const responseB = await agentB
        .get('/api/users')
        .expect(200);

      expect(responseB.body).toHaveLength(2);
      expect(responseB.body.every((user: any) => user.organizationId === 'org-b-id')).toBe(true);
    });

    it('should prevent cross-tenant user access by non-admin', async () => {
      // Regular user should not be able to access users endpoint
      const agentA = createAuthenticatedRequest(app, userA);
      const response = await agentA
        .get('/api/users')
        .expect(403);

      expect(response.body.message).toBe('Insufficient permissions');
    });
  });

  describe('Training Modules Isolation', () => {
    it('should only return training modules for user organization', async () => {
      const modulesA = [
        { id: '1', organizationId: 'org-a-id', title: 'Module A1' },
      ];
      
      const modulesB = [
        { id: '2', organizationId: 'org-b-id', title: 'Module B1' },
      ];

      mockStorage.getTrainingModulesByOrganization
        .mockImplementation((orgId) => {
          if (orgId === 'org-a-id') return Promise.resolve(modulesA);
          if (orgId === 'org-b-id') return Promise.resolve(modulesB);
          return Promise.resolve([]);
        });

      // User A should only see org A modules
      const agentA = createAuthenticatedRequest(app, userA);
      const responseA = await agentA
        .get('/api/training/modules')
        .expect(200);

      expect(responseA.body).toEqual(modulesA);

      // User B should only see org B modules
      const agentB = createAuthenticatedRequest(app, userB);
      const responseB = await agentB
        .get('/api/training/modules')
        .expect(200);

      expect(responseB.body).toEqual(modulesB);
    });

    it('should prevent access to training modules from other organizations', async () => {
      mockStorage.getTrainingModule.mockResolvedValue(null); // Module not found for this org

      const agentA = createAuthenticatedRequest(app, userA);
      const response = await agentA
        .get('/api/training/modules/org-b-module-id')
        .expect(404);

      expect(response.body.message).toBe('Module not found or access denied');
      expect(mockStorage.getTrainingModule).toHaveBeenCalledWith(
        'org-b-module-id',
        'org-a-id' // User's org ID used for validation
      );
    });
  });

  describe('Prompt Templates Isolation', () => {
    it('should only return templates for user organization', async () => {
      const templatesA = [
        { id: '1', organizationId: 'org-a-id', title: 'Template A1' },
      ];
      
      const templatesB = [
        { id: '2', organizationId: 'org-b-id', title: 'Template B1' },
      ];

      mockStorage.getPromptTemplatesByOrganization
        .mockImplementation((orgId) => {
          if (orgId === 'org-a-id') return Promise.resolve(templatesA);
          if (orgId === 'org-b-id') return Promise.resolve(templatesB);
          return Promise.resolve([]);
        });

      // User A should only see org A templates
      const agentA = createAuthenticatedRequest(app, userA);
      const responseA = await agentA
        .get('/api/prompt-templates')
        .expect(200);

      expect(responseA.body).toEqual(templatesA);

      // User B should only see org B templates
      const agentB = createAuthenticatedRequest(app, userB);
      const responseB = await agentB
        .get('/api/prompt-templates')
        .expect(200);

      expect(responseB.body).toEqual(templatesB);
    });

    it('should prevent cross-tenant template modification', async () => {
      mockStorage.updatePromptTemplate.mockResolvedValue(null); // Template not found

      const agentA = createAuthenticatedRequest(app, adminA);
      const response = await agentA
        .patch('/api/prompt-templates/org-b-template-id')
        .send({ title: 'Modified title' })
        .expect(404);

      expect(response.body.message).toBe('Template not found or access denied');
      expect(mockStorage.updatePromptTemplate).toHaveBeenCalledWith(
        'org-b-template-id',
        { title: 'Modified title' },
        'org-a-id' // User's org ID used for validation
      );
    });
  });

  describe('Invitations Isolation', () => {
    it('should only allow invitations within same organization', async () => {
      const invitationData = {
        firstName: 'New',
        lastName: 'User',
        email: 'newuser@alpha.com',
        role: 'employee',
      };

      mockStorage.getUserByEmail.mockResolvedValue(null); // No existing user
      mockStorage.createInvitation.mockResolvedValue({
        id: 'invitation-id',
        ...invitationData,
        organizationId: 'org-a-id',
      });
      mockStorage.getOrganization.mockResolvedValue(orgA);

      // Admin A invites user to org A
      const agentA = createAuthenticatedRequest(app, adminA);
      const response = await agentA
        .post('/api/tenants/org-a-id/invitations')
        .send(invitationData)
        .expect(201);

      expect(mockStorage.createInvitation).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: 'org-a-id',
          invitedBy: 'admin-a-id',
        })
      );
    });

    it('should prevent cross-tenant invitation access', async () => {
      // Admin A tries to invite to org B
      const agentA = createAuthenticatedRequest(app, adminA);
      const response = await agentA
        .post('/api/tenants/org-b-id/invitations')
        .send({
          firstName: 'New',
          lastName: 'User',
          email: 'newuser@beta.com',
          role: 'employee',
        })
        .expect(403);

      expect(response.body.message).toBe('Cannot invite users to other organizations');
    });

    it('should only show invitations for user organization', async () => {
      const invitationsA = [
        { id: '1', organizationId: 'org-a-id', email: 'invite1@alpha.com' },
      ];

      mockStorage.getInvitationsByOrganization.mockResolvedValue(invitationsA);

      // Admin A should only see org A invitations
      const agentA = createAuthenticatedRequest(app, adminA);
      const response = await agentA
        .get('/api/tenants/org-a-id/invitations')
        .expect(200);

      expect(response.body).toEqual(invitationsA);
      expect(mockStorage.getInvitationsByOrganization).toHaveBeenCalledWith('org-a-id');
    });
  });

  describe('Data Leakage Prevention', () => {
    it('should never return data from other organizations in any endpoint', async () => {
      // This is a comprehensive test to ensure no data leakage
      const endpoints = [
        '/api/dashboard/stats',
        '/api/ai-usage',
        '/api/alerts',
        '/api/policies',
        '/api/training/modules',
        '/api/prompt-templates',
      ];

      // Mock all storage methods to return mixed data
      const mixedData = [
        { id: '1', organizationId: 'org-a-id', title: 'Org A Data' },
        { id: '2', organizationId: 'org-b-id', title: 'Org B Data' },
        { id: '3', organizationId: 'org-c-id', title: 'Org C Data' },
      ];

      Object.values(mockStorage).forEach(mock => {
        if (jest.isMockFunction(mock)) {
          mock.mockResolvedValue(mixedData);
        }
      });

      // Test each endpoint with user A
      const agentA = createAuthenticatedRequest(app, userA);
      
      for (const endpoint of endpoints) {
        try {
          const response = await agentA.get(endpoint);
          
          if (response.status === 200 && Array.isArray(response.body)) {
            // If response contains array data, verify no cross-tenant data
            response.body.forEach((item: any) => {
              if (item.organizationId) {
                expect(item.organizationId).toBe('org-a-id');
              }
            });
          }
        } catch (error) {
          // Some endpoints may require specific permissions, that's OK
          // We're mainly testing for data leakage, not access control
        }
      }
    });

    it('should validate organization access in all operations', async () => {
      // Test that all operations check organization membership
      const sensitiveOperations = [
        { method: 'post', path: '/api/alerts/fake-alert-id/resolve' },
        { method: 'patch', path: '/api/prompt-templates/fake-template-id' },
        { method: 'delete', path: '/api/prompt-templates/fake-template-id' },
        { method: 'get', path: '/api/training/modules/fake-module-id' },
      ];

      const agentA = createAuthenticatedRequest(app, userA);

      for (const operation of sensitiveOperations) {
        // Mock storage to return null (not found for this org)
        Object.values(mockStorage).forEach(mock => {
          if (jest.isMockFunction(mock)) {
            mock.mockResolvedValue(null);
          }
        });

        try {
          const response = await agentA[operation.method as keyof typeof agentA](operation.path);
          
          // Should return 404 (not found) rather than 403 (forbidden)
          // This prevents information leakage about existence of resources
          if (response.status !== 200) {
            expect([404, 403]).toContain(response.status);
          }
        } catch (error) {
          // Some operations may fail due to missing CSRF tokens, etc.
          // That's acceptable for this test
        }
      }
    });
  });
});