# PromptSentinel - GenAI Governance Platform

PromptSentinel is a comprehensive SaaS platform designed for detecting and managing Shadow AI usage, enforcing AI policies, and ensuring compliance with POPIA and GDPR regulations in South African businesses.

## 🚀 Features

### Core Functionality
- **Shadow AI Detection**: Monitor unauthorized usage of AI tools like ChatGPT, Gemini, Copilot, and Claude
- **Policy Management**: Create and enforce AI usage policies across your organization
- **Real-time Alerts**: Get instant notifications for policy violations and security risks
- **PII Detection**: Advanced detection of personally identifiable information in AI prompts
- **Compliance Reporting**: Generate POPIA and GDPR compliance reports
- **Training Center**: Interactive training modules for responsible AI adoption
- **Multi-tenant Architecture**: Support for multiple organizations and departments

### Monitoring Agent
- **Browser Extension**: Lightweight monitoring for web-based AI tools
- **Desktop Agent**: Comprehensive monitoring for desktop applications
- **Clipboard Monitoring**: Detect sensitive data in copy-paste operations
- **Real-time Logging**: Secure transmission of usage data to central dashboard

### Role-Based Access Control
- **Super Admin**: Full platform access and configuration
- **Security Admin**: Monitor alerts and manage security policies
- **Policy Manager**: Create and update AI usage policies
- **Team Manager**: Oversee department-level AI usage
- **Standard Employee**: Access approved tools and training

## 🛠 Tech Stack

### Frontend
- **React 18** with TypeScript
- **Tailwind CSS** for styling
- **Shadcn UI** components
- **React Query** for data fetching
- **Wouter** for routing

### Backend
- **Express.js** with TypeScript
- **PostgreSQL** with Drizzle ORM
- **JWT Authentication** with session management
- **bcrypt** for password hashing
- **CORS** and security middleware

### Browser Extension
- **Manifest V3** Chrome Extension
- **Vanilla JavaScript** for content scripts
- **Chrome APIs** for tab monitoring and storage

## 📦 Installation

### Prerequisites
- Node.js 18+ 
- PostgreSQL database
- Chrome/Chromium browser (for extension)

### 1. Clone the Repository
```bash
git clone https://github.com/your-org/promptsentinel.git
cd promptsentinel
