import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import type { Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { organizations, users, verificationTokens } from '@shared/schema';
import { nanoid } from 'nanoid';
import { sendEmail, generateVerificationEmail } from '../mailer';

interface PasswordValidationResult {
  isValid: boolean;
  errors: string[];
}

function validatePasswordStrength(password: string): PasswordValidationResult {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

function validateEmailDomain(email: string, domain: string): boolean {
  const emailDomain = email.split('@')[1]?.toLowerCase();
  const companyDomain = domain.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '');
  
  return emailDomain === companyDomain;
}

export async function registerCompany(req: Request, res: Response) {
  const { company, admin } = req.body;

  // Validate email domain matches company domain
  if (!validateEmailDomain(admin.email, company.domain)) {
    return res.status(400).json({
      success: false,
      error: {
        message: `Email domain must match company domain (${company.domain})`
      }
    });
  }

  // Validate password strength
  const passwordValidation = validatePasswordStrength(admin.password);
  if (!passwordValidation.isValid) {
    return res.status(400).json({
      success: false,
      error: {
        message: `Password does not meet requirements: ${passwordValidation.errors.join(', ')}`
      }
    });
  }

  // Normalize domain
  const normalizedDomain = company.domain.toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '');

  // Check if organization already exists
  const existingOrg = await db
    .select()
    .from(organizations)
    .where(eq(organizations.domain, normalizedDomain))
    .limit(1);

  if (existingOrg.length > 0) {
    return res.status(409).json({
      success: false,
      error: {
        message: 'An organization with this domain already exists'
      }
    });
  }

  // Check if admin email already exists
  const existingUser = await db
    .select()
    .from(users)
    .where(eq(users.email, admin.email.toLowerCase()))
    .limit(1);

  if (existingUser.length > 0) {
    return res.status(409).json({
      success: false,
      error: {
        message: 'A user with this email already exists'
      }
    });
  }

  // Hash password
  const passwordHash = await bcrypt.hash(admin.password, 10);

  // Create organization
  const [newOrg] = await db.insert(organizations).values({
    name: company.name,
    domain: normalizedDomain,
    industry: company.industry,
    size: company.size,
    status: 'pending_verification'
  }).returning();

  // Create admin user with unique username
  const username = admin.email.split('@')[0] + '_' + company.domain.split('.')[0];
  const [adminUser] = await db.insert(users).values({
    username: username,
    email: admin.email.toLowerCase(),
    password: passwordHash,
    firstName: admin.firstName,
    lastName: admin.lastName,
    role: 'super_admin',
    organizationId: newOrg.id,
    department: company.industry,
    isActive: true
  }).returning();

  // Generate domain verification token
  const domainVerificationToken = crypto.randomBytes(32).toString('hex');
  
  await db.insert(verificationTokens).values({
    organizationId: newOrg.id,
    token: domainVerificationToken,
    type: 'domain',
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
  });

  // Generate email verification token
  const emailVerificationToken = crypto.randomBytes(32).toString('hex');
  
  await db.insert(verificationTokens).values({
    organizationId: newOrg.id,
    token: emailVerificationToken,
    type: 'email',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
  });

  // Send verification email
  try {
    const verificationEmail = generateVerificationEmail(
      adminUser.email,
      `${admin.firstName} ${admin.lastName}`,
      emailVerificationToken
    );
    await sendEmail(verificationEmail);
  } catch (error) {
    console.error('Failed to send verification email:', error);
  }

  // Generate next steps
  const nextSteps = [
    'Check your email for a verification link (sent to ' + admin.email + ')',
    `OR add a TXT record to your DNS: promptsentinel-verify=${domainVerificationToken}`,
    'Use GET /api/auth/verification-instructions for detailed DNS setup guide',
    'Use POST /api/auth/verify-dns to check DNS verification status',
    'Once verified, you can invite team members and configure policies'
  ];

  res.status(201).json({
    success: true,
    data: {
      organization: {
        id: newOrg.id,
        name: newOrg.name,
        domain: newOrg.domain,
        status: newOrg.status
      },
      admin: {
        id: adminUser.id,
        email: adminUser.email,
        firstName: admin.firstName,
        lastName: admin.lastName,
        role: adminUser.role
      },
      domainVerificationToken,
      emailVerificationToken,
      nextSteps
    }
  });
}

export async function verifyDomain(req: Request, res: Response) {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Verification token required'
      }
    });
  }

  // Find token
  const tokenRecord = await db
    .select()
    .from(verificationTokens)
    .where(eq(verificationTokens.token, token))
    .limit(1);

  if (tokenRecord.length === 0) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Invalid verification token'
      }
    });
  }

  const [verToken] = tokenRecord;

  // Check if expired
  if (verToken.expiresAt < new Date()) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Verification token has expired'
      }
    });
  }

  // Update organization status
  const [updatedOrg] = await db
    .update(organizations)
    .set({ 
      status: 'active',
      updatedAt: new Date()
    })
    .where(eq(organizations.id, verToken.organizationId))
    .returning();

  res.json({
    success: true,
    data: {
      organization: {
        id: updatedOrg.id,
        name: updatedOrg.name,
        domain: updatedOrg.domain,
        status: updatedOrg.status,
        verified: true
      },
      message: 'Domain verified successfully'
    }
  });
}