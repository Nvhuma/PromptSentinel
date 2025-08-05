import { Request, Response } from 'express';
import { eq, and } from 'drizzle-orm';
import { db } from '../db';
import { organizations, verificationTokens, users } from '@shared/schema';
import dns from 'dns';
import { promisify } from 'util';

const resolveTxt = promisify(dns.resolveTxt);

/**
 * Verify email link token
 */
export async function verifyEmailToken(req: Request, res: Response) {
  const { token } = req.params;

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
    .where(and(
      eq(verificationTokens.token, token),
      eq(verificationTokens.type, 'email')
    ))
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

  // Update organization status to active
  const [updatedOrg] = await db
    .update(organizations)
    .set({ 
      status: 'active',
      updatedAt: new Date()
    })
    .where(eq(organizations.id, verToken.organizationId))
    .returning();

  // Mark organization as verified
  // Note: Users table doesn't have isEmailVerified field in current schema

  res.json({
    success: true,
    data: {
      organization: {
        id: updatedOrg.id,
        name: updatedOrg.name,
        domain: updatedOrg.domain,
        status: updatedOrg.status
      },
      message: 'Email verified successfully. Your organization is now active.'
    }
  });
}

/**
 * Get DNS verification instructions
 */
export async function getVerificationInstructions(req: Request, res: Response) {
  const { organizationId, domain } = req.query;

  if (!organizationId || !domain) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Organization ID and domain are required'
      }
    });
  }

  // Get verification token for the organization
  const tokenRecord = await db
    .select()
    .from(verificationTokens)
    .where(and(
      eq(verificationTokens.organizationId, organizationId as string),
      eq(verificationTokens.type, 'domain')
    ))
    .limit(1);

  if (tokenRecord.length === 0) {
    return res.status(404).json({
      success: false,
      error: {
        message: 'No verification token found for this organization'
      }
    });
  }

  const [verToken] = tokenRecord;

  const instructions = {
    method: 'DNS TXT Record',
    steps: [
      {
        step: 1,
        description: 'Log in to your DNS provider (where you manage your domain)',
        details: 'This could be your domain registrar (GoDaddy, Namecheap, etc.) or DNS hosting service (Cloudflare, Route53, etc.)'
      },
      {
        step: 2,
        description: 'Add a new TXT record',
        details: 'Navigate to your DNS management page and create a new TXT record'
      },
      {
        step: 3,
        description: 'Configure the TXT record',
        record: {
          type: 'TXT',
          name: '@' + (domain === 'root' ? '' : ` or ${domain}`),
          value: `promptsentinel-verify=${verToken.token}`,
          ttl: '3600 (or default)'
        }
      },
      {
        step: 4,
        description: 'Save the record and wait for propagation',
        details: 'DNS changes can take up to 48 hours to propagate, but usually complete within a few minutes'
      },
      {
        step: 5,
        description: 'Verify your domain',
        details: 'Once the record is added, click the "Verify DNS" button or call POST /api/auth/verify-dns'
      }
    ],
    verificationString: `promptsentinel-verify=${verToken.token}`,
    expiresAt: verToken.expiresAt,
    alternativeMethods: [
      {
        method: 'Email Verification',
        description: 'Verify ownership through an email sent to admin@yourdomain.com',
        available: true
      },
      {
        method: 'HTML File Upload',
        description: 'Upload a verification file to your website root',
        available: false,
        comingSoon: true
      }
    ]
  };

  res.json({
    success: true,
    data: instructions
  });
}

/**
 * Verify DNS records
 */
export async function verifyDNS(req: Request, res: Response) {
  const { organizationId, domain } = req.body;

  if (!organizationId || !domain) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Organization ID and domain are required'
      }
    });
  }

  // Get organization and verification token
  const org = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);

  if (org.length === 0) {
    return res.status(404).json({
      success: false,
      error: {
        message: 'Organization not found'
      }
    });
  }

  const tokenRecord = await db
    .select()
    .from(verificationTokens)
    .where(and(
      eq(verificationTokens.organizationId, organizationId),
      eq(verificationTokens.type, 'domain')
    ))
    .limit(1);

  if (tokenRecord.length === 0) {
    return res.status(404).json({
      success: false,
      error: {
        message: 'No verification token found'
      }
    });
  }

  const [verToken] = tokenRecord;
  const expectedValue = `promptsentinel-verify=${verToken.token}`;

  try {
    // Look up TXT records for the domain
    const txtRecords = await resolveTxt(domain);
    
    // Flatten the array of arrays and check for our verification string
    const allTxtValues = txtRecords.flat();
    const isVerified = allTxtValues.some(value => value === expectedValue);

    if (isVerified) {
      // Update organization status to active
      const [updatedOrg] = await db
        .update(organizations)
        .set({ 
          status: 'active',
          updatedAt: new Date()
        })
        .where(eq(organizations.id, organizationId))
        .returning();

      res.json({
        success: true,
        data: {
          organization: {
            id: updatedOrg.id,
            name: updatedOrg.name,
            domain: updatedOrg.domain,
            status: updatedOrg.status
          },
          message: 'Domain verified successfully via DNS',
          dnsRecords: allTxtValues
        }
      });
    } else {
      res.status(400).json({
        success: false,
        error: {
          message: 'DNS verification failed. TXT record not found or incorrect.',
          expectedValue,
          foundRecords: allTxtValues,
          hint: 'Make sure the TXT record has propagated. DNS changes can take up to 48 hours.'
        }
      });
    }
  } catch (error: any) {
    console.error('DNS lookup error:', error);
    
    // Provide helpful error messages based on the error type
    if (error.code === 'ENOTFOUND') {
      res.status(400).json({
        success: false,
        error: {
          message: 'Domain not found. Please check the domain name.',
          domain,
          hint: 'Make sure you entered the correct domain without http:// or www.'
        }
      });
    } else if (error.code === 'ENODATA') {
      res.status(400).json({
        success: false,
        error: {
          message: 'No TXT records found for this domain.',
          domain,
          expectedValue,
          hint: 'Add the TXT record to your DNS and wait for propagation.'
        }
      });
    } else {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to verify DNS records',
          details: error.message
        }
      });
    }
  }
}