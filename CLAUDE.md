# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PromptSentinel is a full-stack TypeScript SaaS platform for GenAI governance and compliance in South African businesses. It monitors Shadow AI usage, enforces AI policies, and ensures POPIA and GDPR compliance through multi-tenant architecture.

## Commands

### Development
- `npm run dev` - Start development server (runs backend on Express + frontend via Vite)
- `npm run check` - Run TypeScript type checking
- `npm run db:push` - Push database schema changes using Drizzle Kit

### Production
- `npm run build` - Build both frontend (Vite) and backend (esbuild)
- `npm start` - Start production server

## Architecture

### Tech Stack
- **Frontend**: React 18 + TypeScript, Tailwind CSS, Shadcn UI, React Query, Wouter routing
- **Backend**: Express.js + TypeScript, Passport.js authentication, session-based auth
- **Database**: PostgreSQL with Drizzle ORM
- **Browser Extension**: Manifest V3 Chrome extension for AI tool monitoring

### Project Structure
```
client/src/          - React frontend application
server/              - Express.js backend with API routes
shared/schema.ts     - Shared database schema and types (Drizzle ORM)
agent/               - Chrome extension for monitoring AI tools
```

### Key Architecture Patterns

**Multi-tenant SaaS**: Organizations with role-based access control (super_admin, security_admin, policy_manager, team_manager, standard_employee, auditor)

**Authentication**: Session-based auth with Passport.js local strategy, bcrypt password hashing

**Database Relations**: Complex multi-tenant schema with organizations, users, policies, AI usage logs, alerts, training modules, compliance reports, and prompt templates

**Frontend State**: React Query for server state, custom hooks for auth and mobile detection

**API Design**: RESTful endpoints under `/api/` with authentication middleware, organized in `server/routes.ts`

**Browser Extension**: Monitors ChatGPT, Gemini, Copilot, Claude, Midjourney usage with content scripts

### Path Aliases
- `@/*` - Points to `client/src/*`
- `@shared/*` - Points to `shared/*`

## Database Schema

The application uses a comprehensive multi-tenant schema with the following key entities:
- Organizations (with verification and status management)
- Users (with role-based permissions per organization)
- AI Usage Logs (tracking tool usage with PII detection)
- Policies (configurable AI governance rules)
- Alerts (security and compliance violations)
- Training Modules (with quiz completion tracking)
- Compliance Reports (POPIA/GDPR reporting)
- Prompt Templates (pre-approved AI prompts)

## Development Notes

**Database**: Uses Drizzle ORM with PostgreSQL. Schema is defined in `shared/schema.ts` with proper relations and type inference.

**Authentication**: Users belong to organizations. Authentication state is managed through Express sessions and React context.

**Extension Integration**: The Chrome extension communicates with the backend to log AI tool usage and detect policy violations.

**Multi-tenant**: All data is scoped to organizations. Users can only access data within their organization.

**Compliance Focus**: Built specifically for South African businesses with POPIA and GDPR compliance features.