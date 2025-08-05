import express from 'express';
import request from 'supertest';
import { registerRoutes } from '../../server/routes';
import { storage } from '../../server/storage';
import type { User } from '@shared/schema';

// Mock storage for testing
export const mockStorage = {
  // Organizations
  createOrganization: jest.fn(),
  getOrganization: jest.fn(),
  getOrganizationByDomain: jest.fn(),
  updateOrganization: jest.fn(),
  getOrganizationStats: jest.fn(),

  // Users
  createUser: jest.fn(),
  getUser: jest.fn(),
  getUserByEmail: jest.fn(),
  getUsersByOrganization: jest.fn(),
  updateUser: jest.fn(),

  // Authentication
  sessionStore: {
    get: jest.fn(),
    set: jest.fn(),
    destroy: jest.fn(),
    all: jest.fn(),
    length: jest.fn(),
    clear: jest.fn(),
    touch: jest.fn(),
  },

  // AI Usage Logs
  createAiUsageLog: jest.fn(),
  getAiUsageLogsByOrganization: jest.fn(),

  // Alerts
  createAlert: jest.fn(),
  getAlertsByOrganization: jest.fn(),
  getUnresolvedAlerts: jest.fn(),
  resolveAlert: jest.fn(),

  // Policies
  createPolicy: jest.fn(),
  getPoliciesByOrganization: jest.fn(),

  // Training
  createTrainingModule: jest.fn(),
  getTrainingModulesByOrganization: jest.fn(),
  getTrainingModule: jest.fn(),
  createTrainingCompletion: jest.fn(),
  getTrainingCompletionsByUser: jest.fn(),

  // Compliance
  createComplianceReport: jest.fn(),
  getComplianceReportsByOrganization: jest.fn(),

  // Prompt Templates
  createPromptTemplate: jest.fn(),
  getPromptTemplatesByOrganization: jest.fn(),
  updatePromptTemplate: jest.fn(),
  deletePromptTemplate: jest.fn(),

  // Verification
  createVerificationToken: jest.fn(),
  getVerificationToken: jest.fn(),
  markVerificationTokenUsed: jest.fn(),

  // Invitations
  createInvitation: jest.fn(),
  getInvitation: jest.fn(),
  getInvitationsByOrganization: jest.fn(),
  markInvitationAccepted: jest.fn(),
};

export function createTestApp() {
  const app = express();
  
  // Mock the storage module
  jest.doMock('../../server/storage', () => ({
    storage: mockStorage,
  }));

  // Apply minimal middleware for testing
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  return app;
}

export function createAuthenticatedRequest(app: express.Application, user: Partial<User>) {
  const agent = request.agent(app);
  
  // Mock authentication middleware
  app.use((req, res, next) => {
    req.isAuthenticated = () => true;
    req.user = user as User;
    next();
  });

  return agent;
}

export function createUnauthenticatedRequest(app: express.Application) {
  const agent = request.agent(app);
  
  // Mock authentication middleware to return false
  app.use((req, res, next) => {
    req.isAuthenticated = () => false;
    req.user = undefined;
    next();
  });

  return agent;
}

export function resetAllMocks() {
  Object.values(mockStorage).forEach(mock => {
    if (jest.isMockFunction(mock)) {
      mock.mockReset();
    } else if (typeof mock === 'object' && mock !== null) {
      Object.values(mock).forEach(nestedMock => {
        if (jest.isMockFunction(nestedMock)) {
          nestedMock.mockReset();
        }
      });
    }
  });
}

// Helper to create a test user session
export function createTestSession(user: Partial<User>) {
  return {
    passport: {
      user: user.id,
    },
    user,
  };
}

// Utility to simulate CSRF token
export function mockCSRFToken() {
  return 'test-csrf-token-12345';
}