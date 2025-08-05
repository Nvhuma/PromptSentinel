import { hashPassword } from '../../server/auth';
import type { 
  InsertOrganization, 
  InsertUser, 
  InsertPolicy,
  InsertAlert,
  InsertAiUsageLog,
  InsertTrainingModule,
  InsertPromptTemplate 
} from '@shared/schema';

export const createTestOrganization = (overrides: Partial<InsertOrganization> = {}): InsertOrganization => ({
  name: 'Test Corp',
  domain: 'testcorp.com',
  industry: 'Technology',
  size: '50-200',
  settings: {},
  ...overrides,
});

export const createTestUser = async (overrides: Partial<InsertUser> = {}): Promise<InsertUser> => ({
  username: 'testuser@testcorp.com',
  email: 'testuser@testcorp.com',
  password: await hashPassword('TestPassword123!'),
  firstName: 'Test',
  lastName: 'User',
  role: 'standard_employee',
  organizationId: 'test-org-id',
  department: 'Engineering',
  isActive: true,
  ...overrides,
});

export const createTestSuperAdmin = async (overrides: Partial<InsertUser> = {}): Promise<InsertUser> => ({
  username: 'admin@testcorp.com',
  email: 'admin@testcorp.com',
  password: await hashPassword('AdminPassword123!'),
  firstName: 'Super',
  lastName: 'Admin',
  role: 'super_admin',
  organizationId: 'test-org-id',
  department: 'Administration',
  isActive: true,
  ...overrides,
});

export const createTestPolicy = (overrides: Partial<InsertPolicy> = {}): InsertPolicy => ({
  organizationId: 'test-org-id',
  name: 'Test AI Usage Policy',
  description: 'Test policy for AI tool usage',
  rules: {
    allowedTools: ['chatgpt', 'claude'],
    restrictedData: ['pii', 'financial'],
    approvalRequired: false,
  },
  isActive: true,
  createdBy: 'test-user-id',
  ...overrides,
});

export const createTestAlert = (overrides: Partial<InsertAlert> = {}): InsertAlert => ({
  organizationId: 'test-org-id',
  userId: 'test-user-id',
  title: 'Test Security Alert',
  description: 'PII data detected in AI tool usage',
  severity: 'high',
  violationType: 'pii_detected',
  aiTool: 'chatgpt',
  metadata: {
    url: 'https://chat.openai.com',
    piiTypes: ['email', 'phone'],
  },
  isResolved: false,
  ...overrides,
});

export const createTestAiUsageLog = (overrides: Partial<InsertAiUsageLog> = {}): InsertAiUsageLog => ({
  userId: 'test-user-id',
  organizationId: 'test-org-id',
  aiTool: 'chatgpt',
  url: 'https://chat.openai.com',
  action: 'prompt_submitted',
  metadata: {
    prompt: 'Test prompt',
    response: 'Test response',
  },
  hasPiiData: false,
  piiDetails: null,
  ...overrides,
});

export const createTestTrainingModule = (overrides: Partial<InsertTrainingModule> = {}): InsertTrainingModule => ({
  organizationId: 'test-org-id',
  title: 'AI Security Training',
  description: 'Learn about secure AI usage practices',
  content: {
    sections: [
      {
        title: 'Introduction',
        content: 'Welcome to AI security training',
      },
    ],
  },
  quizQuestions: [
    {
      question: 'What is PII?',
      options: ['Personal Info', 'Public Info', 'Private Info', 'Protected Info'],
      correct: 0,
    },
  ],
  passingScore: 80,
  isActive: true,
  createdBy: 'test-user-id',
  ...overrides,
});

export const createTestPromptTemplate = (overrides: Partial<InsertPromptTemplate> = {}): InsertPromptTemplate => ({
  organizationId: 'test-org-id',
  title: 'Test Prompt Template',
  description: 'A template for testing',
  category: 'general',
  department: 'Engineering',
  template: 'Please analyze {data} and provide insights on {topic}',
  variables: ['data', 'topic'],
  tags: ['analysis', 'general'],
  isActive: true,
  createdBy: 'test-user-id',
  ...overrides,
});

// Create test data for different multi-tenant scenarios
export const createMultiTenantTestData = () => ({
  // Organization A
  orgA: createTestOrganization({
    name: 'Alpha Corp',
    domain: 'alpha.com',
  }),
  userA: createTestUser({
    email: 'user@alpha.com',
    username: 'user@alpha.com',
  }),
  
  // Organization B
  orgB: createTestOrganization({
    name: 'Beta Inc',
    domain: 'beta.com',
  }),
  userB: createTestUser({
    email: 'user@beta.com',
    username: 'user@beta.com',
  }),
});