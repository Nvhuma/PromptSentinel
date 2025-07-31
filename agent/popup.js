// PromptSentinel Popup Script
class PromptSentinelPopup {
  constructor() {
    this.initializeElements();
    this.setupEventListeners();
    this.loadConfiguration();
    this.loadActivityLog();
  }

  initializeElements() {
    this.statusIndicator = document.getElementById('status-indicator');
    this.monitoringToggle = document.getElementById('monitoring-toggle');
    this.apiEndpointInput = document.getElementById('api-endpoint');
    this.userIdInput = document.getElementById('user-id');
    this.organizationIdInput = document.getElementById('organization-id');
    this.testConnectionBtn = document.getElementById('test-connection');
    this.saveConfigBtn = document.getElementById('save-config');
    this.activityLog = document.getElementById('activity-log');
    this.clearLogsBtn = document.getElementById('clear-logs');
  }

  setupEventListeners() {
    this.monitoringToggle.addEventListener('click', () => {
      this.toggleMonitoring();
    });

    this.testConnectionBtn.addEventListener('click', () => {
      this.testConnection();
    });

    this.saveConfigBtn.addEventListener('click', () => {
      this.saveConfiguration();
    });

    this.clearLogsBtn.addEventListener('click', () => {
      this.clearActivityLogs();
    });

    // Auto-save on input changes
    [this.apiEndpointInput, this.userIdInput, this.organizationIdInput].forEach(input => {
      input.addEventListener('change', () => {
        this.saveConfiguration();
      });
    });
  }

  async loadConfiguration() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });
      
      if (response.success) {
        const config = response.data;
        
        this.apiEndpointInput.value = config.apiEndpoint || 'http://localhost:5000/api/ai-usage';
        this.userIdInput.value = config.userId || '';
        this.organizationIdInput.value = config.organizationId || '';
        
        this.updateMonitoringToggle(config.isEnabled || false);
        this.updateStatus(config);
      }
    } catch (error) {
      console.error('Failed to load configuration:', error);
      this.showStatus('Error loading configuration', 'status-disconnected');
    }
  }

  async saveConfiguration() {
    try {
      const config = {
        apiEndpoint: this.apiEndpointInput.value.trim(),
        userId: this.userIdInput.value.trim(),
        organizationId: this.organizationIdInput.value.trim(),
        lastConfigured: new Date().toISOString()
      };

      const response = await chrome.runtime.sendMessage({ 
        type: 'SET_CONFIG', 
        config 
      });

      if (response.success) {
        this.showStatus('Configuration saved', 'status-connected');
        setTimeout(() => {
          this.updateStatus(config);
        }, 2000);
      } else {
        this.showStatus('Failed to save configuration', 'status-disconnected');
      }
    } catch (error) {
      console.error('Failed to save configuration:', error);
      this.showStatus('Error saving configuration', 'status-disconnected');
    }
  }

  async testConnection() {
    try {
      this.testConnectionBtn.disabled = true;
      this.testConnectionBtn.textContent = 'Testing...';

      const endpoint = this.apiEndpointInput.value.trim();
      
      if (!endpoint) {
        this.showStatus('Please enter API endpoint', 'status-warning');
        return;
      }

      const response = await chrome.runtime.sendMessage({
        type: 'TEST_CONNECTION',
        endpoint
      });

      if (response.success && response.connected) {
        this.showStatus('Connection successful', 'status-connected');
      } else {
        this.showStatus('Connection failed', 'status-disconnected');
      }
    } catch (error) {
      console.error('Connection test failed:', error);
      this.showStatus('Connection test error', 'status-disconnected');
    } finally {
      this.testConnectionBtn.disabled = false;
      this.testConnectionBtn.textContent = 'Test Connection';
    }
  }

  async toggleMonitoring() {
    try {
      const currentConfig = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });
      
      if (!currentConfig.success) {
        this.showStatus('Error loading configuration', 'status-disconnected');
        return;
      }

      const isEnabled = !currentConfig.data.isEnabled;
      
      const response = await chrome.runtime.sendMessage({
        type: 'SET_CONFIG',
        config: { isEnabled }
      });

      if (response.success) {
        this.updateMonitoringToggle(isEnabled);
        this.showStatus(
          isEnabled ? 'Monitoring enabled' : 'Monitoring disabled',
          isEnabled ? 'status-connected' : 'status-warning'
        );
      } else {
        this.showStatus('Failed to update monitoring status', 'status-disconnected');
      }
    } catch (error) {
      console.error('Failed to toggle monitoring:', error);
      this.showStatus('Error updating monitoring', 'status-disconnected');
    }
  }

  async loadActivityLog() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_ACTIVITY_LOG' });
      
      if (response.success && response.logs.length > 0) {
        this.displayActivityLogs(response.logs);
      } else {
        this.activityLog.innerHTML = '<div class="activity-item">No activity logged yet</div>';
      }
    } catch (error) {
      console.error('Failed to load activity log:', error);
      this.activityLog.innerHTML = '<div class="activity-item">Error loading activity log</div>';
    }
  }

  async clearActivityLogs() {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'SET_CONFIG',
        config: { activityLogs: [] }
      });

      if (response.success) {
        this.activityLog.innerHTML = '<div class="activity-item">Activity logs cleared</div>';
        this.showStatus('Activity logs cleared', 'status-connected');
      } else {
        this.showStatus('Failed to clear logs', 'status-disconnected');
      }
    } catch (error) {
      console.error('Failed to clear activity logs:', error);
      this.showStatus('Error clearing logs', 'status-disconnected');
    }
  }

  displayActivityLogs(logs) {
    if (!logs || logs.length === 0) {
      this.activityLog.innerHTML = '<div class="activity-item">No activity logged yet</div>';
      return;
    }

    const logHtml = logs.slice(0, 10).map(log => {
      const timestamp = new Date(log.timestamp).toLocaleTimeString();
      const url = new URL(log.url).hostname;
      return `<div class="activity-item">${timestamp} - ${log.type} on ${url}</div>`;
    }).join('');

    this.activityLog.innerHTML = logHtml;
  }

  updateStatus(config) {
    const hasConfig = config.userId && config.organizationId && config.apiEndpoint;
    const isEnabled = config.isEnabled;

    if (!hasConfig) {
      this.showStatus('Configuration required', 'status-warning');
    } else if (isEnabled) {
      this.showStatus('Monitoring active', 'status-connected');
    } else {
      this.showStatus('Monitoring disabled', 'status-warning');
    }
  }

  updateMonitoringToggle(isEnabled) {
    if (isEnabled) {
      this.monitoringToggle.classList.add('active');
    } else {
      this.monitoringToggle.classList.remove('active');
    }
  }

  showStatus(message, className) {
    this.statusIndicator.textContent = message;
    this.statusIndicator.className = `status ${className}`;
  }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PromptSentinelPopup();
});
