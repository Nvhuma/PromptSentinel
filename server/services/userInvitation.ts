import { Request, Response } from 'express';
import { eq, and } from 'drizzle-orm';
import { db } from '../db';
import { organizations, users, invitations } from '@shared/schema';
import { sendEmail, generateInvitationEmail } from '../mailer';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { z } from 'zod';

// Validation schemas
export const inviteUserSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  role: z.enum(['super_admin', 'team_manager', 'standard_employee']).default('standard_employee'),
  department: z.string().optional()
});

export const acceptInvitationSchema = z.object({
  password: z.string().min(8).regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
    'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
  )
});

/**
 * Send invitation email to new user
 */
export async function sendInvitation(req: Request, res: Response) {
  if (!req.user || !req.user.organizationId) {
    return res.status(401).json({
      success: false,
      error: { message: 'Unauthorized' }
    });
  }

  const { email, firstName, lastName, role, department } = req.body;

  try {
    // Get organization details
    const [organization] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, req.user.organizationId))
      .limit(1);

    if (!organization) {
      return res.status(404).json({
        success: false,
        error: { message: 'Organization not found' }
      });
    }

    // Validate email domain matches organization domain
    const emailDomain = email.split('@')[1]?.toLowerCase();
    const orgDomain = organization.domain.toLowerCase();

    if (emailDomain !== orgDomain) {
      return res.status(400).json({
        success: false,
        error: { 
          message: `Email domain must match organization domain (${orgDomain})`,
          field: 'email'
        }
      });
    }

    // Check if user already exists
    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (existingUser.length > 0) {
      return res.status(409).json({
        success: false,
        error: { message: 'A user with this email already exists' }
      });
    }

    // Check if invitation already exists and is pending
    const existingInvitation = await db
      .select()
      .from(invitations)
      .where(and(
        eq(invitations.email, email.toLowerCase()),
        eq(invitations.status, 'pending')
      ))
      .limit(1);

    if (existingInvitation.length > 0) {
      return res.status(409).json({
        success: false,
        error: { message: 'An invitation has already been sent to this email' }
      });
    }

    // Generate invitation token
    const invitationToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    // Create invitation record
    const [invitation] = await db.insert(invitations).values({
      organizationId: req.user.organizationId,
      email: email.toLowerCase(),
      firstName,
      lastName,
      role,
      department,
      token: invitationToken,
      expiresAt,
      invitedBy: req.user.id,
      status: 'pending'
    }).returning();

    // Send invitation email
    try {
      const invitationEmailContent = generateInvitationEmail(
        email,
        `${firstName} ${lastName}`,
        organization.name,
        invitationToken
      );
      await sendEmail(invitationEmailContent);
    } catch (error) {
      console.error('Failed to send invitation email:', error);
      // Continue even if email fails - admin can resend
    }

    res.json({
      success: true,
      data: {
        invitation: {
          id: invitation.id,
          email: invitation.email,
          firstName: invitation.firstName,
          lastName: invitation.lastName,
          role: invitation.role,
          expiresAt: invitation.expiresAt,
          status: invitation.status
        },
        message: 'Invitation sent successfully'
      }
    });
  } catch (error) {
    console.error('Error sending invitation:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to send invitation' }
    });
  }
}

/**
 * Validate invitation token
 */
export async function validateInvitation(req: Request, res: Response) {
  const { token } = req.params;

  if (!token) {
    return res.status(400).json({
      success: false,
      error: { message: 'Invitation token required' }
    });
  }

  try {
    // Find invitation
    const [invitation] = await db
      .select({
        id: invitations.id,
        email: invitations.email,
        firstName: invitations.firstName,
        lastName: invitations.lastName,
        role: invitations.role,
        department: invitations.department,
        expiresAt: invitations.expiresAt,
        status: invitations.status,
        organizationName: organizations.name
      })
      .from(invitations)
      .innerJoin(organizations, eq(invitations.organizationId, organizations.id))
      .where(eq(invitations.token, token))
      .limit(1);

    if (!invitation) {
      return res.status(404).json({
        success: false,
        error: { message: 'Invalid invitation token' }
      });
    }

    // Check if expired
    if (invitation.expiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        error: { 
          message: 'Invitation has expired',
          expiredAt: invitation.expiresAt
        }
      });
    }

    // Check if already accepted
    if (invitation.status === 'accepted') {
      return res.status(400).json({
        success: false,
        error: { message: 'Invitation has already been accepted' }
      });
    }

    res.json({
      success: true,
      data: {
        email: invitation.email,
        firstName: invitation.firstName,
        lastName: invitation.lastName,
        organizationName: invitation.organizationName,
        role: invitation.role,
        department: invitation.department,
        valid: true
      }
    });
  } catch (error) {
    console.error('Error validating invitation:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to validate invitation' }
    });
  }
}

/**
 * Accept invitation and create user account
 */
export async function acceptInvitation(req: Request, res: Response) {
  const { token } = req.params;
  const { password } = req.body;

  if (!token) {
    return res.status(400).json({
      success: false,
      error: { message: 'Invitation token required' }
    });
  }

  try {
    // Find invitation with organization
    const [invitation] = await db
      .select()
      .from(invitations)
      .where(eq(invitations.token, token))
      .limit(1);

    if (!invitation) {
      return res.status(404).json({
        success: false,
        error: { message: 'Invalid invitation token' }
      });
    }

    // Check if expired
    if (invitation.expiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        error: { 
          message: 'Invitation has expired',
          expiredAt: invitation.expiresAt
        }
      });
    }

    // Check if already accepted
    if (invitation.status === 'accepted') {
      return res.status(400).json({
        success: false,
        error: { message: 'Invitation has already been accepted' }
      });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create username from email and organization
    const [organization] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, invitation.organizationId))
      .limit(1);

    const username = invitation.email.split('@')[0] + '_' + organization.domain.split('.')[0];

    // Create user account
    const [newUser] = await db.insert(users).values({
      username,
      email: invitation.email,
      password: passwordHash,
      firstName: invitation.firstName,
      lastName: invitation.lastName,
      role: invitation.role,
      organizationId: invitation.organizationId,
      department: invitation.department,
      isActive: true
    }).returning();

    // Update invitation status
    await db
      .update(invitations)
      .set({ 
        status: 'accepted',
        acceptedAt: new Date()
      })
      .where(eq(invitations.id, invitation.id));

    res.json({
      success: true,
      data: {
        user: {
          id: newUser.id,
          email: newUser.email,
          firstName: newUser.firstName,
          lastName: newUser.lastName,
          role: newUser.role,
          organizationId: newUser.organizationId
        },
        message: 'Account created successfully. You can now log in.'
      }
    });
  } catch (error) {
    console.error('Error accepting invitation:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to create account' }
    });
  }
}