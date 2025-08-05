import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Organization, User, RegisterCompanyDto, VerificationToken } from '../models';
import { AppError } from '../middleware/errorHandler';
import { validatePasswordStrength, validateEmailDomain } from '../utils/passwordValidator';
import logger from '../utils/logger';

export class CompanyService {
  // In-memory storage (replace with database in production)
  private organizations: Map<string, Organization> = new Map();
  private users: Map<string, User> = new Map();
  private verificationTokens: Map<string, VerificationToken> = new Map();
  private nextOrgId = 1;
  private nextUserId = 1;
  private nextTokenId = 1;

  /**
   * Register a new company with admin user
   */
  async registerCompany(data: RegisterCompanyDto): Promise<{
    organization: Organization;
    admin: User;
    verificationToken: string;
    nextSteps: string[];
  }> {
    const { company, admin } = data;

    // Validate email domain matches company domain
    if (!validateEmailDomain(admin.email, company.domain)) {
      throw new AppError(
        `Email domain must match company domain (${company.domain})`,
        400
      );
    }

    // Validate password strength
    const passwordValidation = validatePasswordStrength(admin.password);
    if (!passwordValidation.isValid) {
      throw new AppError(
        `Password does not meet requirements: ${passwordValidation.errors.join(', ')}`,
        400
      );
    }

    // Check if organization already exists
    const existingOrg = Array.from(this.organizations.values()).find(
      org => org.domain.toLowerCase() === company.domain.toLowerCase()
    );
    if (existingOrg) {
      throw new AppError('An organization with this domain already exists', 409);
    }

    // Check if admin email already exists
    const existingUser = Array.from(this.users.values()).find(
      u => u.email.toLowerCase() === admin.email.toLowerCase()
    );
    if (existingUser) {
      throw new AppError('A user with this email already exists', 409);
    }

    // Create organization
    const organization: Organization = {
      id: String(this.nextOrgId++),
      name: company.name,
      domain: company.domain.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, ''),
      industry: company.industry,
      size: company.size,
      status: 'pending_verification',
      verified: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Generate verification token
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const tokenRecord: VerificationToken = {
      id: String(this.nextTokenId++),
      organizationId: organization.id,
      token: verificationToken,
      type: 'domain',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      createdAt: new Date()
    };

    // Hash admin password
    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS || '10');
    const passwordHash = await bcrypt.hash(admin.password, saltRounds);

    // Create admin user
    const adminUser: User = {
      id: String(this.nextUserId++),
      email: admin.email.toLowerCase(),
      username: admin.email.split('@')[0],
      passwordHash,
      firstName: admin.firstName,
      lastName: admin.lastName,
      isActive: true,
      role: 'super_admin',
      organizationId: organization.id,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Store records
    this.organizations.set(organization.id, organization);
    this.users.set(adminUser.id, adminUser);
    this.verificationTokens.set(verificationToken, tokenRecord);

    logger.info(`Company registered: ${organization.name} (${organization.domain})`);
    logger.info(`Admin user created: ${adminUser.email}`);

    // Generate next steps
    const nextSteps = [
      `Add a TXT record to your DNS: promptsentinel-verify=${verificationToken}`,
      'The record should be added to your root domain',
      'Verification will be completed within 24 hours',
      'You can check verification status using the /api/auth/verify-domain endpoint',
      'Once verified, you can invite team members and configure policies'
    ];

    return {
      organization,
      admin: adminUser,
      verificationToken,
      nextSteps
    };
  }

  /**
   * Get organization by domain
   */
  async getOrganizationByDomain(domain: string): Promise<Organization | null> {
    const normalizedDomain = domain.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '');
    const org = Array.from(this.organizations.values()).find(
      o => o.domain === normalizedDomain
    );
    return org || null;
  }

  /**
   * Verify domain ownership
   */
  async verifyDomain(token: string): Promise<Organization> {
    const tokenRecord = this.verificationTokens.get(token);
    
    if (!tokenRecord) {
      throw new AppError('Invalid verification token', 400);
    }

    if (tokenRecord.usedAt) {
      throw new AppError('Verification token has already been used', 400);
    }

    if (tokenRecord.expiresAt < new Date()) {
      throw new AppError('Verification token has expired', 400);
    }

    const organization = this.organizations.get(tokenRecord.organizationId);
    if (!organization) {
      throw new AppError('Organization not found', 404);
    }

    // Mark organization as verified
    organization.status = 'active';
    organization.verified = true;
    organization.verifiedAt = new Date();
    organization.updatedAt = new Date();

    // Mark token as used
    tokenRecord.usedAt = new Date();

    logger.info(`Organization verified: ${organization.name} (${organization.domain})`);

    return organization;
  }

  /**
   * Get all organizations (for testing)
   */
  async getAllOrganizations(): Promise<Organization[]> {
    return Array.from(this.organizations.values());
  }
}