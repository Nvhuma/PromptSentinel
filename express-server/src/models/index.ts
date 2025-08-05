// Model interfaces and types
export interface BaseModel {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

// User model with enhanced roles
export interface User extends BaseModel {
  email: string;
  username: string;
  passwordHash: string;
  isActive: boolean;
  role: 'super_admin' | 'admin' | 'manager' | 'user';
  organizationId?: string;
  firstName?: string;
  lastName?: string;
}

// Organization model
export interface Organization extends BaseModel {
  name: string;
  domain: string;
  industry: string;
  size: 'small' | 'medium' | 'large' | 'enterprise';
  status: 'pending_verification' | 'active' | 'suspended';
  verificationToken?: string;
  verificationTokenExpiry?: Date;
  verified: boolean;
  verifiedAt?: Date;
}

// Company registration DTO
export interface RegisterCompanyDto {
  company: {
    name: string;
    domain: string;
    industry: string;
    size: 'small' | 'medium' | 'large' | 'enterprise';
  };
  admin: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  };
}

// Domain verification token
export interface VerificationToken {
  id: string;
  organizationId: string;
  token: string;
  type: 'domain' | 'email';
  expiresAt: Date;
  usedAt?: Date;
  createdAt: Date;
}

// Example model for type safety
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
    details?: any;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
  };
}