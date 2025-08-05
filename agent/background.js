// PromptSentinel Background Script
class PromptSentinelBackground {
  constructor() {
    this.setupListeners();
  }

  setupListeners() {
    // Handle extension installation
    chrome.runtime.onInstalled.addListener((details) => {
      if (details.reason === 'install') {
        this.handleInstallation();
      }
    });

    // Handle messages from popup or content scripts
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true; // Keep message channel open for async response
    });

    // Monitor tab updates to detect AI tool navigation
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete' && tab.url) {
        this.checkAIToolAccess(tab);
      }
    });
  }

  async handleInstallation() {
    try {
      // Open configuration page
      await chrome.tabs.create({
        url: chrome.runtime.getURL('popup.html')
      });

      // Set default configuration
      await chrome.storage.local.set({
        isEnabled: false,
        apiEndpoint: 'http://localhost:5000/api/ai-usage',
        userId: null,
        organizationId: null,
        lastConfigured: null
      });

      console.log('PromptSentinel: Extension installed and configured');
    } catch (error) {
      console.error('PromptSentinel: Installation error', error);
    }
  }

  async handleMessage(message, sender, sendResponse) {
    try {
      switch (message.type) {
        case 'GET_CONFIG':
          const config = await chrome.storage.local.get([
            'isEnabled', 'apiEndpoint', 'userId', 'organizationId'
          ]);
          sendResponse({ success: true, data: config });
          break;

        case 'SET_CONFIG':
          await chrome.storage.local.set(message.config);
          sendResponse({ success: true });
          break;

        case 'TEST_CONNECTION':
          const testResult = await this.testAPIConnection(message.endpoint);
          sendResponse({ success: true, connected: testResult });
          break;
          
        case 'LOGOUT':
          // Clear stored authentication data
          await chrome.storage.local.remove(['userId', 'organizationId', 'csrfToken']);
          sendResponse({ success: true });
          break;

        case 'GET_ACTIVITY_LOG':
          const logs = await this.getActivityLogs();
          sendResponse({ success: true, logs });
          break;

        default:
          sendResponse({ success: false, error: 'Unknown message type' });
      }
    } catch (error) {
      console.error('PromptSentinel: Message handling error', error);
      sendResponse({ success: false, error: error.message });
    }
  }

  async checkAIToolAccess(tab) {
    try {
      const config = await chrome.storage.local.get(['isEnabled', 'userId', 'organizationId']);
      
      if (!config.isEnabled || !config.userId || !config.organizationId) {
        return;
      }

      const aiTools = [
        'chat.openai.com',
        'gemini.google.com',
        'bard.google.com',
        'copilot.microsoft.com',
        'claude.ai',
        'midjourney.com'
      ];

      const isAITool = aiTools.some(tool => tab.url.includes(tool));

      if (isAITool) {
        // Log the tool access
        await this.logActivity({
          type: 'tool_access',
          url: tab.url,
          title: tab.title,
          timestamp: new Date().toISOString()
        });

        // Show notification if enabled
        await this.showAccessNotification(tab.title);
      }
    } catch (error) {
      console.error('PromptSentinel: AI tool access check error', error);
    }
  }

  async testAPIConnection(endpoint) {
    try {
      // First get CSRF token
      const csrfResponse = await fetch(endpoint.replace('/ai-usage', '/csrf-token'), {
        method: 'GET',
        credentials: 'include'
      });
      
      if (!csrfResponse.ok) {
        return false;
      }
      
      const { token } = await csrfResponse.json();
      
      // Test user endpoint with CSRF token
      const response = await fetch(endpoint.replace('/ai-usage', '/user'), {
        method: 'GET',
        credentials: 'include',
        headers: {
          'X-CSRF-Token': token,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        // Store CSRF token for future requests
        await chrome.storage.local.set({ csrfToken: token });
      }
      
      return response.ok;
    } catch (error) {
      console.error('PromptSentinel: API connection test failed', error);
      return false;
    }
  }

  async logActivity(activity) {
    try {
      const logs = await chrome.storage.local.get(['activityLogs']);
      const currentLogs = logs.activityLogs || [];
      
      // Keep only last 100 activities
      const updatedLogs = [activity, ...currentLogs].slice(0, 100);
      
      await chrome.storage.local.set({ activityLogs: updatedLogs });
    } catch (error) {
      console.error('PromptSentinel: Activity logging error', error);
    }
  }

  async getActivityLogs() {
    try {
      const result = await chrome.storage.local.get(['activityLogs']);
      return result.activityLogs || [];
    } catch (error) {
      console.error('PromptSentinel: Get activity logs error', error);
      return [];
    }
  }

  async showAccessNotification(pageTitle) {
    try {
      const config = await chrome.storage.local.get(['showNotifications']);
      
      if (config.showNotifications !== false) { // Default to true
        await chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icon-48.png',
          title: 'PromptSentinel',
          message: `AI tool access detected: ${pageTitle}`,
          priority: 1
        });
      }
    } catch (error) {
      console.error('PromptSentinel: Notification error', error);
    }
  }
}

// Initialize the background script
new PromptSentinelBackground();
