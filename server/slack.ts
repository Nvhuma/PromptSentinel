import { WebClient } from "@slack/web-api";

// Check for Slack credentials
const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN;
const SLACK_CHANNEL_ID = process.env.SLACK_CHANNEL_ID;

// Initialize Slack client only if credentials are provided
const slack = SLACK_BOT_TOKEN ? new WebClient(SLACK_BOT_TOKEN) : null;

export interface SlackNotificationData {
  type: 'pii_detected' | 'policy_violation' | 'unauthorized_tool' | 'new_tool_detected';
  user: {
    firstName: string;
    lastName: string;
    email: string;
    department: string | null;
  };
  details: {
    tool?: string;
    url?: string;
    piiTypes?: string[];
    policyName?: string;
    severity?: string;
    timestamp: Date;
  };
  organizationName: string;
}

/**
 * Sends a Slack notification for AI governance alerts
 */
export async function sendSlackNotification(data: SlackNotificationData): Promise<boolean> {
  // Skip if Slack is not configured
  if (!slack || !SLACK_CHANNEL_ID) {
    console.log('Slack notifications not configured - skipping notification');
    return false;
  }

  try {
    const blocks = buildSlackBlocks(data);
    
    const response = await slack.chat.postMessage({
      channel: SLACK_CHANNEL_ID,
      blocks,
      text: `AI Governance Alert: ${data.type.replace(/_/g, ' ').toUpperCase()}`, // Fallback text
    });

    return response.ok || false;
  } catch (error) {
    console.error('Error sending Slack notification:', error);
    return false;
  }
}

/**
 * Builds Slack block kit message structure
 */
function buildSlackBlocks(data: SlackNotificationData) {
  const { type, user, details, organizationName } = data;
  
  // Get emoji and color based on type
  const alertConfig = {
    pii_detected: { emoji: '🔐', color: '#FF6B6B', title: 'PII Data Detected' },
    policy_violation: { emoji: '⚠️', color: '#FFA94D', title: 'Policy Violation' },
    unauthorized_tool: { emoji: '🚫', color: '#FF4444', title: 'Unauthorized AI Tool' },
    new_tool_detected: { emoji: '🆕', color: '#4ECDC4', title: 'New AI Tool Detected' },
  };

  const config = alertConfig[type];
  const timestamp = new Date(details.timestamp).toLocaleString();

  const blocks: any[] = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `${config.emoji} ${config.title}`,
        emoji: true,
      },
    },
    {
      type: 'section',
      fields: [
        {
          type: 'mrkdwn',
          text: `*User:*\n${user.firstName} ${user.lastName}`,
        },
        {
          type: 'mrkdwn',
          text: `*Email:*\n${user.email}`,
        },
        {
          type: 'mrkdwn',
          text: `*Department:*\n${user.department || 'N/A'}`,
        },
        {
          type: 'mrkdwn',
          text: `*Organization:*\n${organizationName}`,
        },
      ],
    },
  ];

  // Add type-specific details
  if (type === 'pii_detected' && details.piiTypes) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*PII Types Detected:*\n• ${details.piiTypes.join('\n• ')}`,
      },
    });
  }

  if (details.tool || details.url) {
    blocks.push({
      type: 'section',
      fields: [
        ...(details.tool ? [{
          type: 'mrkdwn',
          text: `*AI Tool:*\n${details.tool}`,
        }] : []),
        ...(details.url ? [{
          type: 'mrkdwn',
          text: `*URL:*\n${details.url}`,
        }] : []),
      ],
    });
  }

  if (type === 'policy_violation' && details.policyName) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Policy Violated:*\n${details.policyName}`,
      },
    });
  }

  // Add timestamp and severity
  blocks.push({
    type: 'context',
    elements: [
      {
        type: 'mrkdwn',
        text: `${details.severity ? `Severity: *${details.severity}* | ` : ''}Detected at: ${timestamp}`,
      },
    ],
  });

  // Add action buttons
  blocks.push({
    type: 'actions',
    elements: [
      {
        type: 'button',
        text: {
          type: 'plain_text',
          text: 'View in Dashboard',
          emoji: true,
        },
        url: `${process.env.REPLIT_DOMAINS || 'https://localhost:5000'}/shadow-ai`,
        style: 'primary',
      },
      {
        type: 'button',
        text: {
          type: 'plain_text',
          text: 'Acknowledge',
          emoji: true,
        },
        value: `acknowledge_${type}_${Date.now()}`,
      },
    ],
  });

  return blocks;
}

/**
 * Test Slack connection
 */
export async function testSlackConnection(): Promise<boolean> {
  if (!slack) {
    return false;
  }

  try {
    const result = await slack.auth.test();
    return result.ok || false;
  } catch (error) {
    console.error('Slack connection test failed:', error);
    return false;
  }
}