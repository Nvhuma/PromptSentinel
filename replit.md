# PromptSentinel - GenAI Governance Platform

## Overview

PromptSentinel is a comprehensive SaaS platform designed for detecting and managing Shadow AI usage, enforcing AI policies, and ensuring compliance with POPIA and GDPR regulations in South African businesses. The system monitors unauthorized usage of AI tools like ChatGPT, Gemini, Copilot, and Claude through browser extensions and desktop agents, providing real-time alerts, policy management, and compliance reporting.

## Recent Changes (January 2-5, 2025)

### Tenant Registration & Employee Onboarding
- Implemented complete multi-tenant organization registration flow with domain verification
- Added employee invitation system with token-based authentication
- Created organization signup page with industry and size selection
- Built domain verification page with email-based token validation
- Developed invitation acceptance flow for new employees
- Added "Invite Team Members" management interface for organization administrators
- Enhanced database schema with verification_tokens and invitations tables
- Created mailer service for sending verification and invitation emails
- Updated role system to support OrgAdmin, Manager, and Employee roles

### Domain Verification System (January 3, 2025)
- Implemented comprehensive domain verification system with multiple methods
- Added POST /api/auth/verify-email/:token endpoint for email-based verification
- Created GET /api/auth/verification-instructions endpoint returning detailed DNS setup guide
- Built POST /api/auth/verify-dns endpoint for DNS TXT record verification
- Enhanced registration to generate both email and DNS verification tokens
- Added automatic status update to 'active' upon successful verification
- Created test scripts and comprehensive API documentation
- Integrated DNS lookup functionality using Node.js dns module

### User Invitation System (January 5, 2025)
- Implemented complete user invitation flow with three endpoints:
  - POST /api/users/invite - Send invitations with domain validation
  - GET /api/invitations/validate/:token - Validate invitation tokens
  - POST /api/invitations/accept/:token - Accept invitations and create accounts
- Added email domain validation to ensure users can only join their organization
- Implemented 7-day invitation expiry with status tracking
- Created password strength validation (8+ chars, uppercase, lowercase, number, special char)
- Added role-based access control for invitation sending (super_admin, security_admin, team_manager)
- Updated database schema with department and status fields for invitations
- Created comprehensive test scripts and API documentation

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built using React 18 with TypeScript and follows a modern component-based architecture:
- **Framework**: React 18 with TypeScript for type safety and modern React features
- **Routing**: Wouter for lightweight client-side routing
- **Styling**: Tailwind CSS for utility-first styling with Shadcn UI components for consistent design
- **State Management**: React Query (@tanstack/react-query) for server state management and data fetching
- **Authentication**: Custom auth context with JWT-based session management

### Backend Architecture
The backend uses Express.js with TypeScript providing RESTful API endpoints:
- **Framework**: Express.js with TypeScript for server-side logic
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Authentication**: Passport.js with local strategy, JWT tokens, and bcrypt for password hashing
- **Session Management**: Express-session with PostgreSQL session store
- **Security**: CORS middleware and security best practices

### Browser Extension
Chrome extension built with Manifest V3 for monitoring AI tool usage:
- **Architecture**: Service worker background script with content scripts
- **Monitoring**: Real-time detection of AI tool access and clipboard monitoring
- **Communication**: Chrome messaging API for popup-background-content script communication
- **Storage**: Chrome storage API for configuration and temporary data

## Key Components

### Database Schema
The system uses PostgreSQL with the following core entities:
- **Organizations**: Multi-tenant support with domain-based organization identification
- **Users**: Role-based access control with 5 user roles (super_admin, security_admin, policy_manager, team_manager, standard_employee)
- **Policies**: AI usage policies with JSON-based rules configuration
- **AI Usage Logs**: Comprehensive logging of AI tool interactions with PII detection
- **Alerts**: Real-time alert system with severity levels
- **Training Modules**: Interactive training content with completion tracking
- **Compliance Reports**: POPIA/GDPR compliance reporting

### Role-Based Access Control
The system implements a 5-tier role hierarchy:
1. **Super Admin**: Full platform access and multi-tenant management
2. **Security Admin**: Monitor alerts and security policies
3. **Policy Manager**: Create and update AI usage policies
4. **Team Manager**: Department-level oversight
5. **Standard Employee**: Access to approved tools and training

Additionally, tenant-specific roles:
- **OrgAdmin**: Organization administrator with full control over their tenant
- **Manager**: Team-level management and invitation privileges
- **Employee**: Standard user within the organization

### Monitoring Components
- **Browser Extension**: Lightweight monitoring for web-based AI tools
- **Content Scripts**: Injected scripts for detecting AI tool interactions
- **Background Service**: Coordinates monitoring and data transmission
- **PII Detection**: Client-side detection of sensitive data patterns

## Data Flow

### AI Usage Monitoring Flow
1. Browser extension detects AI tool access or clipboard activity
2. Content script analyzes data for PII patterns
3. Usage data is transmitted securely to backend API
4. Backend validates data and creates usage logs
5. Policy engine evaluates logs against active policies
6. Violations trigger alert creation and notification

### Authentication Flow
1. User authenticates via login form
2. Backend validates credentials using bcrypt
3. JWT token issued and stored in secure session
4. Frontend receives user data and role permissions
5. Protected routes enforce role-based access control

### Training and Compliance Flow
1. Users access training modules through dashboard
2. Progress tracked in training completions table
3. Quiz results and certifications stored
4. Compliance reports generated from aggregated data
5. Administrators can export reports for auditing

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL connection for Neon database
- **drizzle-orm**: Type-safe ORM for database operations
- **@radix-ui/***: Headless UI components for accessibility
- **@tanstack/react-query**: Server state management
- **express-session**: Session management
- **passport**: Authentication middleware
- **bcrypt**: Password hashing

### Development Dependencies
- **Vite**: Build tool and development server
- **TypeScript**: Type checking and compilation
- **Tailwind CSS**: Utility-first CSS framework
- **ESBuild**: Fast JavaScript bundler for production

### Browser Extension Dependencies
- **Chrome APIs**: Extension APIs for tabs, storage, and messaging
- **Vanilla JavaScript**: No framework dependencies for performance

## Deployment Strategy

### Replit Deployment Configuration
- **Platform**: Replit Deployments for hosting
- **Database**: Neon PostgreSQL (configured via DATABASE_URL)
- **Build Process**: Vite builds frontend to dist/public, ESBuild bundles server
- **Environment**: NODE_ENV controls development/production behavior
- **Session Secret**: Required environment variable for session security

### Database Management
- **Migrations**: Drizzle Kit for schema migrations
- **Schema**: Centralized in shared/schema.ts for frontend/backend sharing
- **Connection**: Connection pooling via @neondatabase/serverless

### Security Considerations
- **Authentication**: JWT tokens with secure session storage
- **Password Security**: bcrypt hashing with salt
- **CORS**: Configured for secure cross-origin requests
- **Data Encryption**: Sensitive data encrypted at rest and in transit
- **PII Handling**: Client-side detection with secure transmission

### Multi-tenant Architecture
- **Organization Isolation**: All data scoped by organizationId
- **Domain-based Routing**: Organizations identified by email domain
- **Role-based Access**: Permissions enforced at API and UI level
- **Session Management**: User context includes organization membership

The system is designed for scalability with clean separation of concerns, type safety throughout the stack, and comprehensive monitoring capabilities for enterprise AI governance needs.