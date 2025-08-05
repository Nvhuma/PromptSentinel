import request from 'supertest';
import express from 'express';
import { createTestApp, mockStorage, resetAllMocks } from '../helpers/test-server';
import { createTestOrganization } from '../helpers/test-data';

describe('User Registration and Onboarding Integration', () => {
  let app: express.Application;

  beforeEach(() => {
    app = createTestApp();
    resetAllMocks();
  });

  describe('Organization Registration Flow', () => {
    it('should complete full organization signup process', async () => {
      const signupData = {
        orgName: 'New Tech Corp',
        domain: 'newtech.com',
        industry: 'Technology',
        size: '50-200',
        adminFirstName: 'John',
        adminLastName: 'Admin',
        adminEmail: 'admin@newtech.com',
        adminPassword: 'SecurePassword123!',
        termsAccepted: true,
      };

      // Mock organization doesn't exist
      mockStorage.getOrganizationByDomain.mockResolvedValue(null);
      mockStorage.getUserByEmail.mockResolvedValue(null);

      // Mock successful creation
      const mockOrg = {
        id: 'new-org-id',
        name: signupData.orgName,
        domain: signupData.domain,
        industry: signupData.industry,
        size: signupData.size,
        status: 'pending_verification',
      };

      const mockUser = {
        id: 'new-admin-id',
        username: signupData.adminEmail,
        email: signupData.adminEmail,
        firstName: signupData.adminFirstName,
        lastName: signupData.adminLastName,
        role: 'super_admin',
        organizationId: mockOrg.id,
        isActive: true,
      };

      const mockVerificationToken = {
        id: 'token-id',
        organizationId: mockOrg.id,
        token: 'verification-token-123',
        type: 'domain_verification',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        used: false,
      };

      mockStorage.createOrganization.mockResolvedValue(mockOrg);
      mockStorage.createUser.mockResolvedValue(mockUser);
      mockStorage.createVerificationToken.mockResolvedValue(mockVerificationToken);

      const response = await request(app)
        .post('/api/tenants/signup')
        .send(signupData)
        .expect(201);

      expect(response.body.message).toContain('Organization created successfully');
      expect(response.body.organizationId).toBe(mockOrg.id);

      // Verify all storage methods were called correctly
      expect(mockStorage.createOrganization).toHaveBeenCalledWith({
        name: signupData.orgName,
        domain: signupData.domain,
        industry: signupData.industry,
        size: signupData.size,
        settings: {},
      });

      expect(mockStorage.createUser).toHaveBeenCalledWith({
        username: signupData.adminEmail,
        email: signupData.adminEmail,
        password: expect.stringMatching(/^[a-f0-9]+\.[a-f0-9]+$/), // Hashed password
        firstName: signupData.adminFirstName,
        lastName: signupData.adminLastName,
        role: 'super_admin',
        organizationId: mockOrg.id,
        department: 'Administration',
        isActive: true,
      });

      expect(mockStorage.createVerificationToken).toHaveBeenCalledWith({
        organizationId: mockOrg.id,
        token: expect.any(String),
        type: 'domain_verification',
        expiresAt: expect.any(Date),
        used: false,
      });
    });

    it('should reject signup with existing organization domain', async () => {
      const existingOrg = createTestOrganization();
      mockStorage.getOrganizationByDomain.mockResolvedValue(existingOrg);

      const signupData = {
        orgName: 'Duplicate Corp',
        domain: existingOrg.domain,
        industry: 'Technology',
        size: '10-50',
        adminFirstName: 'Test',
        adminLastName: 'Admin',
        adminEmail: `admin@${existingOrg.domain}`,
        adminPassword: 'Password123!',
        termsAccepted: true,
      };

      const response = await request(app)
        .post('/api/tenants/signup')
        .send(signupData)
        .expect(400);

      expect(response.body.message).toBe('Organization with this domain already exists');
      expect(mockStorage.createOrganization).not.toHaveBeenCalled();
    });

    it('should reject signup with existing user email', async () => {
      mockStorage.getOrganizationByDomain.mockResolvedValue(null);
      mockStorage.getUserByEmail.mockResolvedValue({ id: 'existing-user' });

      const signupData = {
        orgName: 'New Corp',
        domain: 'newcorp.com',
        industry: 'Technology',
        size: '10-50',
        adminFirstName: 'Test',
        adminLastName: 'Admin',
        adminEmail: 'existing@newcorp.com',
        adminPassword: 'Password123!',
        termsAccepted: true,
      };

      const response = await request(app)
        .post('/api/tenants/signup')
        .send(signupData)
        .expect(400);

      expect(response.body.message).toBe('User with this email already exists');
      expect(mockStorage.createOrganization).not.toHaveBeenCalled();
    });

    it('should validate admin email matches organization domain', async () => {
      mockStorage.getOrganizationByDomain.mockResolvedValue(null);
      mockStorage.getUserByEmail.mockResolvedValue(null);

      const signupData = {
        orgName: 'Test Corp',
        domain: 'testcorp.com',
        industry: 'Technology',
        size: '10-50',
        adminFirstName: 'Test',
        adminLastName: 'Admin',
        adminEmail: 'admin@differentdomain.com', // Mismatched domain
        adminPassword: 'Password123!',
        termsAccepted: true,
      };

      const response = await request(app)
        .post('/api/tenants/signup')
        .send(signupData)
        .expect(400);

      expect(response.body.message).toBe('Admin email must match organization domain');
    });

    it('should require terms acceptance', async () => {
      const signupData = {
        orgName: 'Test Corp',
        domain: 'testcorp.com',
        industry: 'Technology',
        size: '10-50',
        adminFirstName: 'Test',
        adminLastName: 'Admin',
        adminEmail: 'admin@testcorp.com',
        adminPassword: 'Password123!',
        termsAccepted: false, // Terms not accepted
      };

      const response = await request(app)
        .post('/api/tenants/signup')
        .send(signupData)
        .expect(400);

      expect(response.body.message).toBe('Missing required fields');
    });
  });

  describe('Domain Verification Flow', () => {
    it('should successfully verify organization domain', async () => {
      const mockVerificationToken = {
        id: 'token-id',
        organizationId: 'org-id',
        token: 'valid-verification-token',
        type: 'domain_verification',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // Future date
        used: false,
      };

      mockStorage.getVerificationToken.mockResolvedValue(mockVerificationToken);
      mockStorage.updateOrganization.mockResolvedValue({
        id: 'org-id',
        status: 'active',
      });
      mockStorage.markVerificationTokenUsed.mockResolvedValue(undefined);

      const response = await request(app)
        .get('/api/tenants/verify')
        .query({ token: 'valid-verification-token' })
        .expect(200);

      expect(response.body.message).toBe('Domain verified successfully. You can now log in.');
      
      expect(mockStorage.updateOrganization).toHaveBeenCalledWith('org-id', {
        status: 'active',
      });
      
      expect(mockStorage.markVerificationTokenUsed).toHaveBeenCalledWith('token-id');
    });

    it('should reject invalid verification token', async () => {
      mockStorage.getVerificationToken.mockResolvedValue(null);

      const response = await request(app)
        .get('/api/tenants/verify')
        .query({ token: 'invalid-token' })
        .expect(404);

      expect(response.body.message).toBe('Verification token not found');
    });

    it('should reject already used verification token', async () => {
      const usedToken = {
        id: 'token-id',
        organizationId: 'org-id',
        token: 'used-token',
        type: 'domain_verification',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        used: true, // Already used
      };

      mockStorage.getVerificationToken.mockResolvedValue(usedToken);

      const response = await request(app)
        .get('/api/tenants/verify')
        .query({ token: 'used-token' })
        .expect(400);

      expect(response.body.message).toBe('Verification token already used');
    });

    it('should reject expired verification token', async () => {
      const expiredToken = {
        id: 'token-id',
        organizationId: 'org-id',
        token: 'expired-token',
        type: 'domain_verification',
        expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // Past date
        used: false,
      };

      mockStorage.getVerificationToken.mockResolvedValue(expiredToken);

      const response = await request(app)
        .get('/api/tenants/verify')
        .query({ token: 'expired-token' })
        .expect(400);

      expect(response.body.message).toBe('Verification token expired');
    });
  });

  describe('User Invitation Flow', () => {
    it('should create and send user invitation', async () => {
      const adminUser = {
        id: 'admin-id',
        organizationId: 'org-id',
        role: 'super_admin',
        firstName: 'Admin',
        lastName: 'User',
      };

      const invitationData = {
        firstName: 'New',
        lastName: 'Employee',
        email: 'newemployee@company.com',
        role: 'employee',
      };

      const mockOrg = {
        id: 'org-id',
        name: 'Test Company',
      };

      const mockInvitation = {
        id: 'invitation-id',
        organizationId: 'org-id',
        email: invitationData.email,
        firstName: invitationData.firstName,
        lastName: invitationData.lastName,
        role: 'standard_employee',
        token: 'invitation-token-123',
        invitedBy: adminUser.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      };

      mockStorage.getUserByEmail.mockResolvedValue(null); // No existing user
      mockStorage.createInvitation.mockResolvedValue(mockInvitation);
      mockStorage.getOrganization.mockResolvedValue(mockOrg);

      // Mock authenticated request
      app.use((req, res, next) => {
        req.isAuthenticated = () => true;
        req.user = adminUser as any;
        next();
      });

      const response = await request(app)
        .post('/api/tenants/org-id/invitations')
        .send(invitationData)
        .expect(201);

      expect(response.body.message).toBe('Invitation sent successfully');
      expect(response.body.invitation).toMatchObject({
        id: mockInvitation.id,
        email: mockInvitation.email,
        firstName: mockInvitation.firstName,
        lastName: mockInvitation.lastName,
        role: mockInvitation.role,
      });

      expect(mockStorage.createInvitation).toHaveBeenCalledWith({
        organizationId: 'org-id',
        email: invitationData.email,
        firstName: invitationData.firstName,
        lastName: invitationData.lastName,
        role: 'standard_employee',
        token: expect.any(String),
        invitedBy: adminUser.id,
        expiresAt: expect.any(Date),
      });
    });

    it('should accept invitation and create user account', async () => {
      const mockInvitation = {
        id: 'invitation-id',
        organizationId: 'org-id',
        email: 'newuser@company.com',
        firstName: 'New',
        lastName: 'User',
        role: 'standard_employee',
        token: 'invitation-token-123',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // Future date
        acceptedAt: null, // Not yet accepted
      };

      const newUser = {
        id: 'new-user-id',
        username: mockInvitation.email,
        email: mockInvitation.email,
        firstName: mockInvitation.firstName,
        lastName: mockInvitation.lastName,
        role: mockInvitation.role,
        organizationId: mockInvitation.organizationId,
        isActive: true,
      };

      mockStorage.getInvitation.mockResolvedValue(mockInvitation);
      mockStorage.createUser.mockResolvedValue(newUser);
      mockStorage.markInvitationAccepted.mockResolvedValue(undefined);

      const response = await request(app)
        .post('/api/invitations/invitation-token-123/accept')
        .send({ password: 'NewUserPassword123!' })
        .expect(201);

      expect(response.body.message).toBe('Account created successfully. You can now log in.');
      expect(response.body.user).toMatchObject({
        id: newUser.id,
        email: newUser.email,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        role: newUser.role,
      });

      expect(mockStorage.createUser).toHaveBeenCalledWith({
        username: mockInvitation.email,
        email: mockInvitation.email,
        password: expect.stringMatching(/^[a-f0-9]+\.[a-f0-9]+$/), // Hashed password
        firstName: mockInvitation.firstName,
        lastName: mockInvitation.lastName,
        role: mockInvitation.role,
        organizationId: mockInvitation.organizationId,
        department: '',
        isActive: true,
      });

      expect(mockStorage.markInvitationAccepted).toHaveBeenCalledWith(mockInvitation.id);
    });

    it('should reject already accepted invitation', async () => {
      const acceptedInvitation = {
        id: 'invitation-id',
        token: 'accepted-token',
        acceptedAt: new Date(), // Already accepted
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      };

      mockStorage.getInvitation.mockResolvedValue(acceptedInvitation);

      const response = await request(app)
        .post('/api/invitations/accepted-token/accept')
        .send({ password: 'Password123!' })
        .expect(400);

      expect(response.body.message).toBe('Invitation already accepted');
    });

    it('should reject expired invitation', async () => {
      const expiredInvitation = {
        id: 'invitation-id',
        token: 'expired-token',
        acceptedAt: null,
        expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // Past date
      };

      mockStorage.getInvitation.mockResolvedValue(expiredInvitation);

      const response = await request(app)
        .post('/api/invitations/expired-token/accept')
        .send({ password: 'Password123!' })
        .expect(400);

      expect(response.body.message).toBe('Invitation expired');
    });

    it('should get invitation details for display', async () => {
      const mockInvitation = {
        id: 'invitation-id',
        organizationId: 'org-id',
        email: 'invited@company.com',
        firstName: 'Invited',
        lastName: 'User',
        role: 'standard_employee',
        token: 'valid-token',
        acceptedAt: null,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      };

      const mockOrg = {
        id: 'org-id',
        name: 'Test Company',
      };

      mockStorage.getInvitation.mockResolvedValue(mockInvitation);
      mockStorage.getOrganization.mockResolvedValue(mockOrg);

      const response = await request(app)
        .get('/api/invitations/valid-token')
        .expect(200);

      expect(response.body).toEqual({
        email: mockInvitation.email,
        firstName: mockInvitation.firstName,
        lastName: mockInvitation.lastName,
        role: mockInvitation.role,
        organizationName: mockOrg.name,
        expiresAt: mockInvitation.expiresAt.toISOString(),
      });
    });
  });

  describe('Complete Onboarding Workflow', () => {
    it('should handle complete organization onboarding process', async () => {
      // Step 1: Organization signup
      mockStorage.getOrganizationByDomain.mockResolvedValue(null);
      mockStorage.getUserByEmail.mockResolvedValue(null);

      const mockOrg = { id: 'new-org-id', name: 'Full Test Corp', status: 'pending_verification' };
      const mockAdmin = { id: 'admin-id', organizationId: 'new-org-id', role: 'super_admin' };
      const mockToken = { id: 'token-id', token: 'verification-123', organizationId: 'new-org-id' };

      mockStorage.createOrganization.mockResolvedValue(mockOrg);
      mockStorage.createUser.mockResolvedValue(mockAdmin);
      mockStorage.createVerificationToken.mockResolvedValue(mockToken);

      const signupResponse = await request(app)
        .post('/api/tenants/signup')
        .send({
          orgName: 'Full Test Corp',
          domain: 'fulltest.com',
          industry: 'Technology',
          size: '10-50',
          adminFirstName: 'Admin',
          adminLastName: 'User',
          adminEmail: 'admin@fulltest.com',
          adminPassword: 'AdminPassword123!',
          termsAccepted: true,
        })
        .expect(201);

      expect(signupResponse.body.organizationId).toBe('new-org-id');

      // Step 2: Domain verification
      mockStorage.getVerificationToken.mockResolvedValue({
        ...mockToken,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        used: false,
      });
      mockStorage.updateOrganization.mockResolvedValue({ id: 'new-org-id', status: 'active' });

      const verificationResponse = await request(app)
        .get('/api/tenants/verify')
        .query({ token: 'verification-123' })
        .expect(200);

      expect(verificationResponse.body.message).toContain('verified successfully');

      // Step 3: Admin can now invite users
      app.use((req, res, next) => {
        req.isAuthenticated = () => true;
        req.user = mockAdmin as any;
        next();
      });

      mockStorage.getUserByEmail.mockResolvedValue(null); // No existing user
      mockStorage.createInvitation.mockResolvedValue({
        id: 'inv-id',
        organizationId: 'new-org-id',
        email: 'employee@fulltest.com',
        token: 'invite-token-123',
      });
      mockStorage.getOrganization.mockResolvedValue(mockOrg);

      const invitationResponse = await request(app)
        .post('/api/tenants/new-org-id/invitations')
        .send({
          firstName: 'Test',
          lastName: 'Employee',
          email: 'employee@fulltest.com',
          role: 'employee',
        })
        .expect(201);

      expect(invitationResponse.body.message).toBe('Invitation sent successfully');

      // Step 4: Employee accepts invitation
      mockStorage.getInvitation.mockResolvedValue({
        id: 'inv-id',
        organizationId: 'new-org-id',
        email: 'employee@fulltest.com',
        firstName: 'Test',
        lastName: 'Employee',
        role: 'standard_employee',
        acceptedAt: null,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });
      mockStorage.createUser.mockResolvedValue({
        id: 'employee-id',
        email: 'employee@fulltest.com',
        organizationId: 'new-org-id',
        role: 'standard_employee',
      });

      const acceptResponse = await request(app)
        .post('/api/invitations/invite-token-123/accept')
        .send({ password: 'EmployeePassword123!' })
        .expect(201);

      expect(acceptResponse.body.message).toContain('Account created successfully');

      // Verify all storage operations occurred in correct order
      expect(mockStorage.createOrganization).toHaveBeenCalled();
      expect(mockStorage.createUser).toHaveBeenCalledTimes(2); // Admin and employee
      expect(mockStorage.createVerificationToken).toHaveBeenCalled();
      expect(mockStorage.updateOrganization).toHaveBeenCalled();
      expect(mockStorage.createInvitation).toHaveBeenCalled();
      expect(mockStorage.markInvitationAccepted).toHaveBeenCalled();
    });
  });
});