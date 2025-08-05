-- Multi-tenant SaaS Platform Database Schema
-- PostgreSQL Database Schema with proper indexes and constraints

-- Create custom ENUM types
CREATE TYPE organization_status AS ENUM ('pending_verification', 'active', 'suspended');
CREATE TYPE plan_type AS ENUM ('free', 'pro', 'enterprise');
CREATE TYPE user_role AS ENUM ('super_admin', 'security_admin', 'policy_manager', 'team_manager', 'standard_employee');
CREATE TYPE user_status AS ENUM ('invited', 'active', 'suspended');
CREATE TYPE verification_method AS ENUM ('email', 'dns');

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

-- Departments table
CREATE TABLE departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    
    -- Foreign key constraint
    CONSTRAINT fk_department_organization 
        FOREIGN KEY (organization_id) 
        REFERENCES organizations(id) 
        ON DELETE CASCADE,
    
    -- Unique constraint per organization
    CONSTRAINT unique_department_name_per_org UNIQUE (organization_id, name),
    
    -- Other constraints
    CONSTRAINT departments_name_not_empty CHECK (length(trim(name)) > 0)
);

-- User-Departments junction table (many-to-many relationship)
CREATE TABLE user_departments (
    user_id UUID NOT NULL,
    department_id UUID NOT NULL,
    is_manager BOOLEAN DEFAULT FALSE NOT NULL,
    
    -- Composite primary key
    PRIMARY KEY (user_id, department_id),
    
    -- Foreign key constraints
    CONSTRAINT fk_user_departments_user 
        FOREIGN KEY (user_id) 
        REFERENCES users(id) 
        ON DELETE CASCADE,
    
    CONSTRAINT fk_user_departments_department 
        FOREIGN KEY (department_id) 
        REFERENCES departments(id) 
        ON DELETE CASCADE
);

-- Invitations table
CREATE TABLE invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL,
    invited_by_user_id UUID NOT NULL,
    email VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    department_id UUID,
    token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    accepted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    
    -- Foreign key constraints
    CONSTRAINT fk_invitation_organization 
        FOREIGN KEY (organization_id) 
        REFERENCES organizations(id) 
        ON DELETE CASCADE,
    
    CONSTRAINT fk_invitation_invited_by 
        FOREIGN KEY (invited_by_user_id) 
        REFERENCES users(id),
    
    CONSTRAINT fk_invitation_department 
        FOREIGN KEY (department_id) 
        REFERENCES departments(id) 
        ON DELETE SET NULL,
    
    -- Other constraints
    CONSTRAINT invitations_email_format CHECK (email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    CONSTRAINT invitations_valid_role CHECK (role IN ('super_admin', 'security_admin', 'policy_manager', 'team_manager', 'standard_employee'))
);

-- Domain Verifications table
CREATE TABLE domain_verifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL,
    verification_token VARCHAR(255) NOT NULL,
    verification_method verification_method NOT NULL,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    
    -- Foreign key constraint
    CONSTRAINT fk_domain_verification_organization 
        FOREIGN KEY (organization_id) 
        REFERENCES organizations(id) 
        ON DELETE CASCADE
);

-- Create indexes for new tables
-- Departments indexes
CREATE INDEX idx_departments_organization_id ON departments(organization_id);
CREATE INDEX idx_departments_name ON departments(name);

-- User-Departments indexes
CREATE INDEX idx_user_departments_user_id ON user_departments(user_id);
CREATE INDEX idx_user_departments_department_id ON user_departments(department_id);
CREATE INDEX idx_user_departments_is_manager ON user_departments(user_id, is_manager) WHERE is_manager = TRUE;

-- Invitations indexes
CREATE INDEX idx_invitations_organization_id ON invitations(organization_id);
CREATE INDEX idx_invitations_email ON invitations(email);
CREATE INDEX idx_invitations_token ON invitations(token);
CREATE INDEX idx_invitations_expires_at ON invitations(expires_at);
CREATE INDEX idx_invitations_accepted_at ON invitations(accepted_at) WHERE accepted_at IS NOT NULL;

-- Domain Verifications indexes
CREATE INDEX idx_domain_verifications_organization_id ON domain_verifications(organization_id);
CREATE INDEX idx_domain_verifications_token ON domain_verifications(verification_token);
CREATE INDEX idx_domain_verifications_verified_at ON domain_verifications(verified_at) WHERE verified_at IS NOT NULL;

-- Create triggers to automatically update updated_at
CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON organizations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comments for documentation
COMMENT ON TABLE organizations IS 'Multi-tenant organizations with their subscription and verification status';
COMMENT ON TABLE users IS 'Users belonging to organizations with role-based access control';
COMMENT ON TABLE departments IS 'Organizational departments for structuring teams within organizations';
COMMENT ON TABLE user_departments IS 'Many-to-many relationship between users and departments with manager flag';
COMMENT ON TABLE invitations IS 'Pending user invitations with expiration and acceptance tracking';
COMMENT ON TABLE domain_verifications IS 'Domain ownership verification records for organizations';

COMMENT ON COLUMN organizations.domain IS 'Unique domain identifier for the organization (e.g., company.com)';
COMMENT ON COLUMN organizations.company_size IS 'Company size ranges: 1-10, 11-50, 51-200, 201-1000, 1000+';
COMMENT ON COLUMN organizations.plan_type IS 'Subscription plan level';

COMMENT ON COLUMN users.password_hash IS 'Bcrypt or similar hashed password - NULL for SSO users';
COMMENT ON COLUMN users.status IS 'User account status - invited users have not yet set their password';

COMMENT ON COLUMN departments.name IS 'Department name unique within organization';
COMMENT ON COLUMN user_departments.is_manager IS 'Flag indicating if user is a manager of this department';
COMMENT ON COLUMN invitations.token IS 'Unique token sent to invited user for acceptance';
COMMENT ON COLUMN invitations.expires_at IS 'Timestamp when invitation expires';
COMMENT ON COLUMN domain_verifications.verification_method IS 'Method used for domain verification (email or DNS)';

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

-- Get users with their departments
SELECT u.full_name, u.email, d.name as department, ud.is_manager
FROM users u
JOIN user_departments ud ON u.id = ud.user_id
JOIN departments d ON ud.department_id = d.id
WHERE u.organization_id = 'your-org-uuid-here'
ORDER BY d.name, ud.is_manager DESC, u.full_name;

-- Find department managers
SELECT u.full_name, u.email, d.name as department
FROM users u
JOIN user_departments ud ON u.id = ud.user_id
JOIN departments d ON ud.department_id = d.id
WHERE ud.is_manager = TRUE AND u.organization_id = 'your-org-uuid-here';

-- Get pending invitations for an organization
SELECT i.*, u.full_name as invited_by_name, d.name as department_name
FROM invitations i
JOIN users u ON i.invited_by_user_id = u.id
LEFT JOIN departments d ON i.department_id = d.id
WHERE i.organization_id = 'your-org-uuid-here' 
  AND i.accepted_at IS NULL 
  AND i.expires_at > CURRENT_TIMESTAMP;

-- Check domain verification status
SELECT o.name, o.domain, dv.verification_method, dv.verified_at
FROM organizations o
LEFT JOIN domain_verifications dv ON o.id = dv.organization_id
WHERE o.status = 'pending_verification';

-- Find expired invitations
SELECT i.email, i.expires_at, o.name as organization
FROM invitations i
JOIN organizations o ON i.organization_id = o.id
WHERE i.accepted_at IS NULL AND i.expires_at < CURRENT_TIMESTAMP;

-- Get organization statistics
SELECT 
    o.name,
    o.plan_type,
    COUNT(DISTINCT u.id) as total_users,
    COUNT(DISTINCT d.id) as total_departments,
    COUNT(DISTINCT CASE WHEN u.status = 'active' THEN u.id END) as active_users,
    COUNT(DISTINCT i.id) FILTER (WHERE i.accepted_at IS NULL AND i.expires_at > CURRENT_TIMESTAMP) as pending_invitations
FROM organizations o
LEFT JOIN users u ON o.id = u.organization_id
LEFT JOIN departments d ON o.id = d.organization_id
LEFT JOIN invitations i ON o.id = i.organization_id
WHERE o.id = 'your-org-uuid-here'
GROUP BY o.id, o.name, o.plan_type;
*/