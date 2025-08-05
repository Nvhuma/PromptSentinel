// PromptSentinel Content Script - AI Tool Usage Monitor
class PromptSentinelMonitor {
  constructor() {
    this.apiEndpoint = 'http://localhost:5000/api/ai-usage';
    this.userId = null;
    this.organizationId = null;
    this.isMonitoring = false;
    this.setupListeners();
    this.initializeUser();
  }

  async initializeUser() {
    try {
      const userData = await chrome.storage.local.get(['userId', 'organizationId', 'apiEndpoint']);
      this.userId = userData.userId;
      this.organizationId = userData.organizationId;
      if (userData.apiEndpoint) {
        this.apiEndpoint = userData.apiEndpoint;
      }
      
      if (this.userId && this.organizationId) {
        this.isMonitoring = true;
        this.detectAITool();
      }
    } catch (error) {
      console.error('PromptSentinel: Failed to initialize user data', error);
    }
  }

  setupListeners() {
    // Monitor for text input and paste events
    document.addEventListener('paste', (event) => {
      if (this.isMonitoring) {
        this.handlePasteEvent(event);
      }
    });

    // Monitor for form submissions
    document.addEventListener('submit', (event) => {
      if (this.isMonitoring) {
        this.handleFormSubmission(event);
      }
    });

    // Monitor for button clicks that might send prompts
    document.addEventListener('click', (event) => {
      if (this.isMonitoring) {
        this.handleSendButtonClick(event);
      }
    });
  }

  detectAITool() {
    const hostname = window.location.hostname;
    const pathname = window.location.pathname;
    
    let aiTool = 'other';
    
    if (hostname.includes('openai.com')) {
      aiTool = 'chatgpt';
    } else if (hostname.includes('gemini.google.com') || hostname.includes('bard.google.com')) {
      aiTool = 'gemini';
    } else if (hostname.includes('copilot.microsoft.com')) {
      aiTool = 'copilot';
    } else if (hostname.includes('claude.ai')) {
      aiTool = 'claude';
    } else if (hostname.includes('midjourney.com') || (hostname.includes('discord.com') && pathname.includes('@me'))) {
      aiTool = 'midjourney';
    }

    this.currentAITool = aiTool;
    this.logToolAccess();
  }

  async handlePasteEvent(event) {
    try {
      const clipboardData = event.clipboardData || window.clipboardData;
      const pastedText = clipboardData.getData('text');
      
      if (pastedText && pastedText.length > 10) {
        const piiDetection = this.detectPII(pastedText);
        
        // Log usage without storing actual PII content
        await this.logUsage({
          action: 'paste',
          metadata: {
            textLength: pastedText.length,
            hasContent: true,
            domain: window.location.hostname
          },
          hasPiiData: piiDetection.hasPII,
          piiDetails: piiDetection.details.map(detail => ({
            type: detail.type,
            count: detail.count
            // Remove examples to avoid storing actual PII
          }))
        });

        if (piiDetection.hasPII) {
          this.showPIIWarning(piiDetection.details);
        }
      }
    } catch (error) {
      console.error('PromptSentinel: Error handling paste event', error);
    }
  }

  async handleFormSubmission(event) {
    try {
      const form = event.target;
      const formData = new FormData(form);
      let textContent = '';
      
      // Extract text from form inputs
      for (let [key, value] of formData.entries()) {
        if (typeof value === 'string') {
          textContent += value + ' ';
        }
      }

      // Also check textarea elements
      const textareas = form.querySelectorAll('textarea');
      textareas.forEach(textarea => {
        textContent += textarea.value + ' ';
      });

      if (textContent.trim().length > 10) {
        const piiDetection = this.detectPII(textContent);
        
        await this.logUsage({
          action: 'submit_prompt',
          metadata: {
            textLength: textContent.length,
            formAction: form.action || 'unknown'
          },
          hasPiiData: piiDetection.hasPII,
          piiDetails: piiDetection.details
        });
      }
    } catch (error) {
      console.error('PromptSentinel: Error handling form submission', error);
    }
  }

  async handleSendButtonClick(event) {
    try {
      const button = event.target;
      const buttonText = button.textContent?.toLowerCase() || '';
      const buttonAriaLabel = button.getAttribute('aria-label')?.toLowerCase() || '';
      
      // Check if this looks like a send button
      const isSendButton = buttonText.includes('send') || 
                          buttonText.includes('submit') || 
                          buttonAriaLabel.includes('send') ||
                          button.type === 'submit';

      if (isSendButton) {
        // Try to find associated input text
        const form = button.closest('form');
        let textContent = '';
        
        if (form) {
          const textInputs = form.querySelectorAll('input[type="text"], textarea');
          textInputs.forEach(input => {
            textContent += input.value + ' ';
          });
        } else {
          // Look for nearby text inputs
          const nearbyInputs = document.querySelectorAll('textarea, input[type="text"]');
          nearbyInputs.forEach(input => {
            if (input.value && input.value.length > 0) {
              textContent += input.value + ' ';
            }
          });
        }

        if (textContent.trim().length > 10) {
          const piiDetection = this.detectPII(textContent);
          
          await this.logUsage({
            action: 'send_message',
            metadata: {
              textLength: textContent.length,
              buttonType: button.type || 'unknown'
            },
            hasPiiData: piiDetection.hasPII,
            piiDetails: piiDetection.details
          });
        }
      }
    } catch (error) {
      console.error('PromptSentinel: Error handling button click', error);
    }
  }

  detectPII(text) {
    const piiPatterns = {
      // South African ID Numbers (13 digits)
      saIdNumber: /\b\d{13}\b/g,
      
      // Email addresses
      email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
      
      // Phone numbers (various formats)
      phone: /(\+27|0)[0-9]{9,10}\b/g,
      
      // Credit card numbers
      creditCard: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
      
      // Bank account numbers (assuming 8-12 digits)
      bankAccount: /\b\d{8,12}\b/g,
      
      // Passport numbers (common patterns)
      passport: /\b[A-Z]{1,2}\d{6,9}\b/g
    };

    const detectedPII = [];
    let hasPII = false;

    for (const [type, pattern] of Object.entries(piiPatterns)) {
      const matches = text.match(pattern);
      if (matches) {
        hasPII = true;
        detectedPII.push({
          type,
          count: matches.length,
          examples: matches.slice(0, 2) // Only store first 2 examples for privacy
        });
      }
    }

    return {
      hasPII,
      details: detectedPII
    };
  }

  showPIIWarning(piiDetails) {
    // Create warning modal
    const warningDiv = document.createElement('div');
    warningDiv.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #fee2e2;
      border: 2px solid #fca5a5;
      color: #991b1b;
      padding: 16px;
      border-radius: 8px;
      box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
      z-index: 10000;
      max-width: 350px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    const piiTypes = piiDetails.map(pii => pii.type).join(', ');
    
    warningDiv.innerHTML = `
      <div style="display: flex; align-items: center; margin-bottom: 8px;">
        <div style="color: #dc2626; margin-right: 8px; font-size: 18px;">⚠️</div>
        <strong>PII Detected</strong>
      </div>
      <p style="margin: 0; font-size: 14px;">
        Sensitive information detected: ${piiTypes}. 
        This activity has been logged for compliance monitoring.
      </p>
      <button onclick="this.parentElement.remove()" style="
        margin-top: 12px;
        background: #dc2626;
        color: white;
        border: none;
        padding: 6px 12px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
      ">Acknowledge</button>
    `;

    document.body.appendChild(warningDiv);

    // Auto-remove after 10 seconds
    setTimeout(() => {
      if (warningDiv.parentElement) {
        warningDiv.remove();
      }
    }, 10000);
  }

  async logToolAccess() {
    await this.logUsage({
      action: 'access_tool',
      metadata: {
        url: window.location.href,
        title: document.title,
        userAgent: navigator.userAgent
      }
    });
  }

  async logUsage(data) {
    if (!this.userId || !this.organizationId) {
      console.warn('PromptSentinel: User not configured, skipping log');
      return;
    }

    try {
      // Get CSRF token from storage
      const { csrfToken } = await chrome.storage.local.get(['csrfToken']);
      
      if (!csrfToken) {
        console.error('PromptSentinel: No CSRF token available');
        return;
      }

      const payload = {
        userId: this.userId,
        organizationId: this.organizationId,
        aiTool: this.currentAITool || 'other',
        url: window.location.href,
        action: data.action,
        metadata: {
          timestamp: new Date().toISOString(),
          ...data.metadata
        },
        hasPiiData: data.hasPiiData || false,
        piiDetails: data.piiDetails || null
      };

      const response = await fetch(this.apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken
        },
        credentials: 'include',
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        console.error('PromptSentinel: Failed to log usage', response.statusText);
      }
    } catch (error) {
      console.error('PromptSentinel: Network error logging usage', error);
    }
  }
}

// Initialize the monitor
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new PromptSentinelMonitor();
  });
} else {
  new PromptSentinelMonitor();
}
