import request from 'supertest';
import express from 'express';
import { createTestApp, mockStorage, resetAllMocks, createAuthenticatedRequest } from '../helpers/test-server';
import { createTestUser, createTestOrganization } from '../helpers/test-data';

describe('API Endpoints', () => {
  let app: express.Application;
  let testUser: any;
  let testOrg: any;

  beforeEach(async () => {
    app = createTestApp();
    resetAllMocks();
    
    testOrg = createTestOrganization();
    testUser = await createTestUser({
      organizationId: 'test-org-id',
      role: 'super_admin',
    });

    mockStorage.getOrganization.mockResolvedValue(testOrg);
  });

  describe('Dashboard Statistics API', () => {
    it('should return organization statistics', async () => {
      const mockStats = {
        totalUsers: 25,
        totalAlerts: 8,
        totalUsageLogs: 150,
        activeAlerts: 3,
        resolvedAlerts: 5,
      };

      mockStorage.getOrganizationStats.mockResolvedValue(mockStats);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .get('/api/dashboard/stats')
        .expect(200);

      expect(response.body).toEqual(mockStats);
      expect(mockStorage.getOrganizationStats).toHaveBeenCalledWith('test-org-id');
    });

    it('should handle stats retrieval errors', async () => {
      mockStorage.getOrganizationStats.mockRejectedValue(new Error('Database error'));

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .get('/api/dashboard/stats')
        .expect(500);

      expect(response.body.message).toBe('Failed to fetch dashboard statistics');
    });
  });

  describe('AI Usage Logs API', () => {
    it('should create AI usage log', async () => {
      const logData = {
        aiTool: 'chatgpt',
        url: 'https://chat.openai.com',
        action: 'prompt_submitted',
        metadata: {
          prompt: 'Test prompt',
          response: 'Test response',
        },
        hasPiiData: false,
      };

      const createdLog = {
        id: 'log-id',
        ...logData,
        userId: testUser.id,
        organizationId: testUser.organizationId,
        timestamp: new Date(),
      };

      mockStorage.createAiUsageLog.mockResolvedValue(createdLog);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .post('/api/ai-usage')
        .set('X-CSRF-Token', 'test-csrf-token')
        .send(logData)
        .expect(201);

      expect(response.body).toEqual(createdLog);
      expect(mockStorage.createAiUsageLog).toHaveBeenCalledWith({
        ...logData,
        userId: testUser.id,
        organizationId: testUser.organizationId,
      });
    });

    it('should create alert when PII is detected', async () => {
      const logData = {
        aiTool: 'chatgpt',
        url: 'https://chat.openai.com',
        action: 'prompt_submitted',
        metadata: { prompt: 'My SSN is 123-45-6789' },
        hasPiiData: true,
        piiDetails: [{ type: 'ssn', value: '123-45-6789' }],
      };

      const createdLog = {
        id: 'log-id',
        ...logData,
        userId: testUser.id,
        organizationId: testUser.organizationId,
        timestamp: new Date(),
      };

      mockStorage.createAiUsageLog.mockResolvedValue(createdLog);
      mockStorage.createAlert.mockResolvedValue({
        id: 'alert-id',
        organizationId: testUser.organizationId,
        userId: testUser.id,
        title: 'PII Data Detected',
        severity: 'high',
        violationType: 'pii_detected',
      });

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .post('/api/ai-usage')
        .set('X-CSRF-Token', 'test-csrf-token')
        .send(logData)
        .expect(201);

      expect(mockStorage.createAlert).toHaveBeenCalledWith({
        organizationId: testUser.organizationId,
        userId: testUser.id,
        title: 'PII Data Detected',
        description: expect.stringContaining('PII'),
        severity: 'high',
        violationType: 'pii_detected',
        aiTool: 'chatgpt',
        metadata: expect.objectContaining({
          logId: 'log-id',
          piiDetails: logData.piiDetails,
        }),
      });
    });

    it('should retrieve AI usage logs for organization', async () => {
      const mockLogs = [
        {
          id: 'log-1',
          userId: testUser.id,
          organizationId: testUser.organizationId,
          aiTool: 'chatgpt',
          action: 'prompt_submitted',
        },
        {
          id: 'log-2',
          userId: testUser.id,
          organizationId: testUser.organizationId,
          aiTool: 'claude',
          action: 'conversation_started',
        },
      ];

      mockStorage.getAiUsageLogsByOrganization.mockResolvedValue(mockLogs);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .get('/api/ai-usage')
        .expect(200);

      expect(response.body).toEqual(mockLogs);
      expect(mockStorage.getAiUsageLogsByOrganization).toHaveBeenCalledWith(testUser.organizationId);
    });
  });

  describe('Alerts API', () => {
    it('should retrieve alerts for organization', async () => {
      const mockAlerts = [
        {
          id: 'alert-1',
          organizationId: testUser.organizationId,
          title: 'PII Data Detected',
          severity: 'high',
          isResolved: false,
        },
        {
          id: 'alert-2',
          organizationId: testUser.organizationId,
          title: 'Unauthorized Access',
          severity: 'critical',
          isResolved: true,
        },
      ];

      mockStorage.getAlertsByOrganization.mockResolvedValue(mockAlerts);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .get('/api/alerts')
        .expect(200);

      expect(response.body).toEqual(mockAlerts);
      expect(mockStorage.getAlertsByOrganization).toHaveBeenCalledWith(testUser.organizationId);
    });

    it('should retrieve unresolved alerts', async () => {
      const unresolvedAlerts = [
        {
          id: 'alert-1',
          organizationId: testUser.organizationId,
          title: 'Active Security Issue',
          severity: 'high',
          isResolved: false,
        },
      ];

      mockStorage.getUnresolvedAlerts.mockResolvedValue(unresolvedAlerts);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .get('/api/alerts/unresolved')
        .expect(200);

      expect(response.body).toEqual(unresolvedAlerts);
      expect(mockStorage.getUnresolvedAlerts).toHaveBeenCalledWith(testUser.organizationId);
    });

    it('should resolve alert', async () => {
      const resolvedAlert = {
        id: 'alert-1',
        organizationId: testUser.organizationId,
        title: 'Resolved Issue',
        isResolved: true,
        resolvedBy: testUser.id,
        resolvedAt: new Date(),
      };

      mockStorage.resolveAlert.mockResolvedValue(resolvedAlert);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .post('/api/alerts/alert-1/resolve')
        .expect(200);

      expect(response.body).toEqual(resolvedAlert);
      expect(mockStorage.resolveAlert).toHaveBeenCalledWith(
        'alert-1',
        testUser.id,
        testUser.organizationId
      );
    });

    it('should return 404 for non-existent alert', async () => {
      mockStorage.resolveAlert.mockResolvedValue(null);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .post('/api/alerts/non-existent-alert/resolve')
        .expect(404);

      expect(response.body.message).toBe('Alert not found or access denied');
    });
  });

  describe('Policies API', () => {
    it('should retrieve policies for organization', async () => {
      const mockPolicies = [
        {
          id: 'policy-1',
          organizationId: testUser.organizationId,
          name: 'AI Usage Policy',
          description: 'Guidelines for AI tool usage',
          isActive: true,
        },
        {
          id: 'policy-2',
          organizationId: testUser.organizationId,
          name: 'Data Protection Policy',
          description: 'Rules for handling sensitive data',
          isActive: true,
        },
      ];

      mockStorage.getPoliciesByOrganization.mockResolvedValue(mockPolicies);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .get('/api/policies')
        .expect(200);

      expect(response.body).toEqual(mockPolicies);
      expect(mockStorage.getPoliciesByOrganization).toHaveBeenCalledWith(testUser.organizationId);
    });

    it('should create policy', async () => {
      const policyData = {
        name: 'New AI Policy',
        description: 'Updated guidelines for AI usage',
        rules: {
          allowedTools: ['chatgpt', 'claude'],
          restrictedData: ['pii', 'financial'],
          approvalRequired: true,
        },
        isActive: true,
      };

      const createdPolicy = {
        id: 'policy-id',
        ...policyData,
        organizationId: testUser.organizationId,
        createdBy: testUser.id,
        createdAt: new Date(),
      };

      mockStorage.createPolicy.mockResolvedValue(createdPolicy);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .post('/api/policies')
        .set('X-CSRF-Token', 'test-csrf-token')
        .send(policyData)
        .expect(201);

      expect(response.body).toEqual(createdPolicy);
      expect(mockStorage.createPolicy).toHaveBeenCalledWith({
        ...policyData,
        organizationId: testUser.organizationId,
        createdBy: testUser.id,
      });
    });
  });

  describe('Training Modules API', () => {
    it('should retrieve training modules for organization', async () => {
      const mockModules = [
        {
          id: 'module-1',
          organizationId: testUser.organizationId,
          title: 'AI Security Basics',
          description: 'Introduction to AI security',
          isActive: true,
        },
        {
          id: 'module-2',
          organizationId: testUser.organizationId,
          title: 'Data Protection Training',
          description: 'Learn about data protection',
          isActive: true,
        },
      ];

      mockStorage.getTrainingModulesByOrganization.mockResolvedValue(mockModules);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .get('/api/training/modules')
        .expect(200);

      expect(response.body).toEqual(mockModules);
      expect(mockStorage.getTrainingModulesByOrganization).toHaveBeenCalledWith(testUser.organizationId);
    });

    it('should create training module', async () => {
      const moduleData = {
        title: 'Advanced AI Security',
        description: 'Advanced topics in AI security',
        content: {
          sections: [
            {
              title: 'Introduction',
              content: 'Welcome to advanced AI security training',
            },
          ],
        },
        quizQuestions: [
          {
            question: 'What is the primary risk of AI?',
            options: ['Performance', 'Security', 'Cost', 'Complexity'],
            correct: 1,
          },
        ],
        passingScore: 80,
        isActive: true,
      };

      const createdModule = {
        id: 'module-id',
        ...moduleData,
        organizationId: testUser.organizationId,
        createdBy: testUser.id,
        createdAt: new Date(),
      };

      mockStorage.createTrainingModule.mockResolvedValue(createdModule);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .post('/api/training/modules')
        .set('X-CSRF-Token', 'test-csrf-token')
        .send(moduleData)
        .expect(201);

      expect(response.body).toEqual(createdModule);
      expect(mockStorage.createTrainingModule).toHaveBeenCalledWith({
        ...moduleData,
        organizationId: testUser.organizationId,
      });
    });

    it('should record training completion', async () => {
      const completionData = {
        moduleId: 'module-1',
        score: 85,
        passed: true,
        answers: ['A', 'B', 'C'],
      };

      const recordedCompletion = {
        id: 'completion-id',
        ...completionData,
        userId: testUser.id,
        completedAt: new Date(),
      };

      mockStorage.createTrainingCompletion.mockResolvedValue(recordedCompletion);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .post('/api/training/complete')
        .set('X-CSRF-Token', 'test-csrf-token')
        .send(completionData)
        .expect(201);

      expect(response.body).toEqual(recordedCompletion);
      expect(mockStorage.createTrainingCompletion).toHaveBeenCalledWith({
        ...completionData,
        userId: testUser.id,
      });
    });

    it('should retrieve training completions for user', async () => {
      const mockCompletions = [
        {
          id: 'completion-1',
          userId: testUser.id,
          moduleId: 'module-1',
          score: 85,
          passed: true,
          completedAt: new Date(),
        },
        {
          id: 'completion-2',
          userId: testUser.id,
          moduleId: 'module-2',
          score: 92,
          passed: true,
          completedAt: new Date(),
        },
      ];

      mockStorage.getTrainingCompletionsByUser.mockResolvedValue(mockCompletions);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .get('/api/training/completions')
        .expect(200);

      expect(response.body).toEqual(mockCompletions);
      expect(mockStorage.getTrainingCompletionsByUser).toHaveBeenCalledWith(testUser.id);
    });

    it('should retrieve specific training module', async () => {
      const mockModule = {
        id: 'module-1',
        organizationId: testUser.organizationId,
        title: 'AI Security Basics',
        description: 'Introduction to AI security',
        content: { sections: [] },
        quizQuestions: [],
        isActive: true,
      };

      mockStorage.getTrainingModule.mockResolvedValue(mockModule);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .get('/api/training/modules/module-1')
        .expect(200);

      expect(response.body).toEqual(mockModule);
      expect(mockStorage.getTrainingModule).toHaveBeenCalledWith('module-1', testUser.organizationId);
    });

    it('should return 404 for non-existent training module', async () => {
      mockStorage.getTrainingModule.mockResolvedValue(null);

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .get('/api/training/modules/non-existent')
        .expect(404);

      expect(response.body.message).toBe('Module not found or access denied');
    });
  });

  describe('Error Handling', () => {
    it('should handle database errors gracefully', async () => {
      mockStorage.getAlertsByOrganization.mockRejectedValue(new Error('Database connection failed'));

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .get('/api/alerts')
        .expect(500);

      expect(response.body.message).toBe('Failed to fetch alerts');
    });

    it('should handle invalid request data', async () => {
      mockStorage.createAiUsageLog.mockRejectedValue(new Error('Invalid data'));

      const agent = createAuthenticatedRequest(app, testUser);
      const response = await agent
        .post('/api/ai-usage')
        .set('X-CSRF-Token', 'test-csrf-token')
        .send({ invalid: 'data' })
        .expect(400);

      expect(response.body.message).toBe('Invalid request data');
    });
  });
});