-- Multi-tenant SaaS Platform Database Schema
-- PostgreSQL Database Schema with proper indexes and constraints

-- Create custom ENUM types
CREATE TYPE organization_status AS ENUM ('pending_verification', 'active', 'suspended');
CREATE TYPE plan_type AS ENUM ('free', 'pro', 'enterprise');
CREATE TYPE user_role AS ENUM ('super_admin', 'security_admin', 'policy_manager', 'team_manager', 'standard_employee');
CREATE TYPE user_status AS ENUM ('invited', 'active', 'suspended');

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Organizations table
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    domain VARCHAR(255) UNIQUE NOT NULL,
    industry VARCHAR(100),
    company_size VARCHAR(50),
    status organization_status NOT NULL DEFAULT 'pending_verification',
    plan_type plan_type NOT NULL DEFAULT 'free',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    
    -- Constraints
    CONSTRAINT organizations_name_not_empty CHECK (length(trim(name)) > 0),
    CONSTRAINT organizations_domain_format CHECK (domain ~ '^[a-z0-9]+([\-\.]{1}[a-z0-9]+)*\.[a-z]{2,}$')
);

-- Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    full_name VARCHAR(255),
    role user_role NOT NULL DEFAULT 'standard_employee',
    status user_status NOT NULL DEFAULT 'invited',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    
    -- Foreign key constraint
    CONSTRAINT fk_user_organization 
        FOREIGN KEY (organization_id) 
        REFERENCES organizations(id) 
        ON DELETE CASCADE,
    
    -- Other constraints
    CONSTRAINT users_email_format CHECK (email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    CONSTRAINT users_email_not_empty CHECK (length(trim(email)) > 0)
);

-- Create indexes for better query performance
-- Organizations indexes
CREATE INDEX idx_organizations_domain ON organizations(domain);
CREATE INDEX idx_organizations_status ON organizations(status);
CREATE INDEX idx_organizations_plan_type ON organizations(plan_type);
CREATE INDEX idx_organizations_created_at ON organizations(created_at DESC);

-- Users indexes
CREATE INDEX idx_users_organization_id ON users(organization_id);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_users_org_email ON users(organization_id, email);
CREATE INDEX idx_users_created_at ON users(created_at DESC);

-- Create a function to automatically update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers to automatically update updated_at
CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON organizations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comments for documentation
COMMENT ON TABLE organizations IS 'Multi-tenant organizations with their subscription and verification status';
COMMENT ON TABLE users IS 'Users belonging to organizations with role-based access control';

COMMENT ON COLUMN organizations.domain IS 'Unique domain identifier for the organization (e.g., company.com)';
COMMENT ON COLUMN organizations.company_size IS 'Company size ranges: 1-10, 11-50, 51-200, 201-1000, 1000+';
COMMENT ON COLUMN organizations.plan_type IS 'Subscription plan level';

COMMENT ON COLUMN users.password_hash IS 'Bcrypt or similar hashed password - NULL for SSO users';
COMMENT ON COLUMN users.status IS 'User account status - invited users have not yet set their password';

-- Sample data insertion (optional - remove in production)
/*
-- Insert a sample organization
INSERT INTO organizations (name, domain, industry, company_size, status, plan_type)
VALUES ('Acme Corporation', 'acme.com', 'Technology', '51-200', 'active', 'pro');

-- Insert sample users
INSERT INTO users (organization_id, email, password_hash, full_name, role, status)
VALUES 
    ((SELECT id FROM organizations WHERE domain = 'acme.com'), 'admin@acme.com', '$2b$10$YourHashedPasswordHere', 'John Admin', 'super_admin', 'active'),
    ((SELECT id FROM organizations WHERE domain = 'acme.com'), 'manager@acme.com', '$2b$10$YourHashedPasswordHere', 'Jane Manager', 'team_manager', 'active'),
    ((SELECT id FROM organizations WHERE domain = 'acme.com'), 'user@acme.com', NULL, 'Bob Employee', 'standard_employee', 'invited');
*/

-- Useful queries for multi-tenant operations
/*
-- Get all active users for an organization
SELECT u.*, o.name as org_name, o.plan_type
FROM users u
JOIN organizations o ON u.organization_id = o.id
WHERE o.domain = 'acme.com' AND u.status = 'active';

-- Count users by role for each organization
SELECT o.name, o.domain, u.role, COUNT(*) as user_count
FROM organizations o
JOIN users u ON o.id = u.organization_id
GROUP BY o.name, o.domain, u.role
ORDER BY o.name, u.role;

-- Find organizations by plan type
SELECT name, domain, company_size, created_at
FROM organizations
WHERE plan_type = 'enterprise' AND status = 'active'
ORDER BY created_at DESC;
*/