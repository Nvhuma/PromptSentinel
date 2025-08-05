// Model interfaces and types
export interface BaseModel {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

// Example User model
export interface User extends BaseModel {
  email: string;
  username: string;
  passwordHash: string;
  isActive: boolean;
  role: 'admin' | 'user';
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