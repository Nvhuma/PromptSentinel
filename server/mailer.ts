// Simple email service stub for development
// In production, you would use a service like SendGrid, AWS SES, etc.

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(options: EmailOptions): Promise<boolean> {
  // In development, just log the email
  console.log('📧 Email would be sent in production:');
  console.log('To:', options.to);
  console.log('Subject:', options.subject);
  console.log('Content:', options.text || options.html);
  console.log('---');
  
  // In production, you would use a real email service here
  // Example with SendGrid:
  // const sgMail = require('@sendgrid/mail');
  // sgMail.setApiKey(process.env.SENDGRID_API_KEY);
  // await sgMail.send(options);
  
  return true;
}

export function generateVerificationEmail(orgName: string, verificationUrl: string): EmailOptions {
  return {
    to: '', // Will be set by caller
    subject: `Verify your domain for ${orgName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #333;">Welcome to PromptSentinel!</h1>
        <p>Thank you for registering ${orgName} with PromptSentinel.</p>
        <p>Please click the link below to verify your domain and activate your account:</p>
        <a href="${verificationUrl}" style="display: inline-block; padding: 12px 24px; background-color: #10b981; color: white; text-decoration: none; border-radius: 6px; margin: 20px 0;">
          Verify Domain
        </a>
        <p>Or copy this link to your browser:</p>
        <p style="word-break: break-all; color: #666;">${verificationUrl}</p>
        <p style="color: #666; font-size: 14px;">This link will expire in 24 hours.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
        <p style="color: #666; font-size: 12px;">
          If you didn't create this account, please ignore this email.
        </p>
      </div>
    `,
    text: `
Welcome to PromptSentinel!

Thank you for registering ${orgName} with PromptSentinel.

Please click the link below to verify your domain and activate your account:
${verificationUrl}

This link will expire in 24 hours.

If you didn't create this account, please ignore this email.
    `.trim()
  };
}

export function generateInvitationEmail(
  inviteeName: string,
  orgName: string,
  inviterName: string,
  acceptUrl: string
): EmailOptions {
  return {
    to: '', // Will be set by caller
    subject: `You're invited to join ${orgName} on PromptSentinel`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #333;">You're Invited!</h1>
        <p>Hi ${inviteeName},</p>
        <p>${inviterName} has invited you to join <strong>${orgName}</strong> on PromptSentinel, an AI governance platform.</p>
        <p>Click the button below to accept the invitation and set up your account:</p>
        <a href="${acceptUrl}" style="display: inline-block; padding: 12px 24px; background-color: #10b981; color: white; text-decoration: none; border-radius: 6px; margin: 20px 0;">
          Accept Invitation
        </a>
        <p>Or copy this link to your browser:</p>
        <p style="word-break: break-all; color: #666;">${acceptUrl}</p>
        <p style="color: #666; font-size: 14px;">This invitation will expire in 7 days.</p>
        <h3 style="color: #333; margin-top: 30px;">What is PromptSentinel?</h3>
        <p>PromptSentinel helps organizations:</p>
        <ul style="color: #666;">
          <li>Monitor AI tool usage across the company</li>
          <li>Ensure compliance with data protection regulations</li>
          <li>Manage AI usage policies</li>
          <li>Provide training on responsible AI use</li>
        </ul>
        <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
        <p style="color: #666; font-size: 12px;">
          If you don't recognize this invitation, you can safely ignore this email.
        </p>
      </div>
    `,
    text: `
You're Invited!

Hi ${inviteeName},

${inviterName} has invited you to join ${orgName} on PromptSentinel, an AI governance platform.

Click the link below to accept the invitation and set up your account:
${acceptUrl}

This invitation will expire in 7 days.

What is PromptSentinel?
PromptSentinel helps organizations:
- Monitor AI tool usage across the company
- Ensure compliance with data protection regulations
- Manage AI usage policies
- Provide training on responsible AI use

If you don't recognize this invitation, you can safely ignore this email.
    `.trim()
  };
}