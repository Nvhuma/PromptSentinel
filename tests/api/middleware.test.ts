import request from 'supertest';
import express from 'express';
import { 
  sanitizeInput, 
  csrfProtection, 
  validateInput, 
  validateContent,
  preventSQLInjection,
  authRateLimit,
  apiRateLimit,
  requireRole,
  validateOrganizationAccess,
  validateEmailSchema,
  validateNameSchema,
  validatePasswordSchema
} from '../../server/middleware';
import { createTestApp, mockStorage, resetAllMocks } from '../helpers/test-server';
import { z } from 'zod';

describe('Security Middleware', () => {
  let app: express.Application;

  beforeEach(() => {
    app = createTestApp();
    resetAllMocks();
  });

  describe('Input Sanitization', () => {
    it('should sanitize XSS attempts in request body', async () => {
      app.use(express.json());
      app.use(sanitizeInput);
      app.post('/test', (req, res) => {
        res.json(req.body);
      });

      const maliciousInput = {
        name: '<script>alert("XSS")</script>',
        description: 'Normal text',
        nested: {
          value: '<img src="x" onerror="alert(1)">',
        },
        array: ['<script>alert("array")</script>', 'normal'],
      };

      const response = await request(app)
        .post('/test')
        .send(maliciousInput)
        .expect(200);

      expect(response.body.name).not.toContain('<script>');
      expect(response.body.name).not.toContain('alert');
      expect(response.body.nested.value).not.toContain('<img');
      expect(response.body.nested.value).not.toContain('onerror');
      expect(response.body.array[0]).not.toContain('<script>');
      expect(response.body.description).toBe('Normal text');
    });

    it('should sanitize query parameters', async () => {
      app.use(sanitizeInput);
      app.get('/test', (req, res) => {
        res.json(req.query);
      });

      const response = await request(app)
        .get('/test')
        .query({ 
          search: '<script>alert("XSS")</script>',
          filter: 'normal'
        })
        .expect(200);

      expect(response.body.search).not.toContain('<script>');
      expect(response.body.search).not.toContain('alert');
      expect(response.body.filter).toBe('normal');
    });

    it('should sanitize URL parameters', async () => {
      app.use(sanitizeInput);
      app.get('/test/:id', (req, res) => {
        res.json(req.params);
      });

      const maliciousId = '<script>alert("XSS")</script>';
      const encodedId = encodeURIComponent(maliciousId);
      
      const response = await request(app)
        .get(`/test/${encodedId}`)
        .expect(200);

      expect(response.body.id).not.toContain('<script>');
      expect(response.body.id).not.toContain('alert');
    });

    it('should handle sanitization errors gracefully', async () => {
      app.use(express.json());
      app.use(sanitizeInput);
      app.post('/test', (req, res) => {
        res.json(req.body);
      });

      // Create circular reference that might cause sanitization to fail
      const circularObj: any = { name: 'test' };
      circularObj.self = circularObj;

      const response = await request(app)
        .post('/test')
        .send(circularObj);

      // Should handle error gracefully
      expect(response.status).toBeOneOf([200, 400]);
    });
  });

  describe('CSRF Protection', () => {
    it('should allow GET requests without CSRF token', async () => {
      app.use(csrfProtection);
      app.get('/test', (req, res) => {
        res.json({ success: true });
      });

      const response = await request(app)
        .get('/test')
        .expect(200);

      expect(response.body.success).toBe(true);
    });

    it('should allow HEAD and OPTIONS requests without CSRF token', async () => {
      app.use(csrfProtection);
      app.head('/test', (req, res) => {
        res.sendStatus(200);
      });
      app.options('/test', (req, res) => {
        res.sendStatus(200);
      });

      await request(app).head('/test').expect(200);
      await request(app).options('/test').expect(200);
    });

    it('should require CSRF token for POST requests', async () => {
      app.use(express.json());
      app.use((req, res, next) => {
        req.session = { csrfToken: 'valid-token' };
        next();
      });
      app.use(csrfProtection);
      app.post('/test', (req, res) => {
        res.json({ success: true });
      });

      // Request without CSRF token should fail
      const response1 = await request(app)
        .post('/test')
        .send({ data: 'test' })
        .expect(403);

      expect(response1.body.message).toBe('CSRF token mismatch');

      // Request with invalid CSRF token should fail
      const response2 = await request(app)
        .post('/test')
        .set('X-CSRF-Token', 'invalid-token')
        .send({ data: 'test' })
        .expect(403);

      expect(response2.body.message).toBe('CSRF token mismatch');

      // Request with valid CSRF token should succeed
      const response3 = await request(app)
        .post('/test')
        .set('X-CSRF-Token', 'valid-token')
        .send({ data: 'test' })
        .expect(200);

      expect(response3.body.success).toBe(true);
    });

    it('should handle missing session gracefully', async () => {
      app.use(express.json());
      app.use(csrfProtection);
      app.post('/test', (req, res) => {
        res.json({ success: true });
      });

      const response = await request(app)
        .post('/test')
        .set('X-CSRF-Token', 'some-token')
        .send({ data: 'test' })
        .expect(403);

      expect(response.body.message).toBe('CSRF token mismatch');
    });
  });

  describe('Input Validation', () => {
    it('should validate input against Zod schema', async () => {
      const schema = z.object({
        name: z.string().min(1).max(50),
        email: z.string().email(),
        age: z.number().min(0).max(120),
      });

      app.use(express.json());
      app.use(validateInput(schema));
      app.post('/test', (req, res) => {
        res.json(req.body);
      });

      // Valid input should pass
      const validData = {
        name: 'John Doe',
        email: 'john@example.com',
        age: 30,
      };

      const response1 = await request(app)
        .post('/test')
        .send(validData)
        .expect(200);

      expect(response1.body).toEqual(validData);

      // Invalid input should fail
      const invalidData = {
        name: '', // Too short
        email: 'invalid-email', // Invalid email
        age: -5, // Negative age
      };

      const response2 = await request(app)
        .post('/test')
        .send(invalidData)
        .expect(400);

      expect(response2.body.message).toBe('Validation error');
      expect(response2.body.errors).toBeInstanceOf(Array);
      expect(response2.body.errors.length).toBeGreaterThan(0);
    });

    it('should provide detailed validation error messages', async () => {
      const schema = z.object({
        email: z.string().email(),
        password: z.string().min(8),
      });

      app.use(express.json());
      app.use(validateInput(schema));
      app.post('/test', (req, res) => {
        res.json(req.body);
      });

      const response = await request(app)
        .post('/test')
        .send({
          email: 'invalid',
          password: '123', // Too short
        })
        .expect(400);

      expect(response.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'email',
            message: expect.stringContaining('email'),
          }),
          expect.objectContaining({
            field: 'password',
            message: expect.stringContaining('8'),
          }),
        ])
      );
    });
  });

  describe('SQL Injection Prevention', () => {
    it('should detect common SQL injection patterns', () => {
      const sqlInjectionAttempts = [
        "'; DROP TABLE users; --",
        "1' OR '1'='1",
        "UNION SELECT * FROM users",
        "'; INSERT INTO users VALUES ('hacker', 'password'); --",
        "1; DELETE FROM users; --",
        "1' UNION SELECT username, password FROM users --",
        "admin'/*",
        "'; EXEC xp_cmdshell('format c:'); --",
      ];

      for (const attempt of sqlInjectionAttempts) {
        expect(preventSQLInjection(attempt)).toBe(true);
      }
    });

    it('should allow legitimate text', () => {
      const legitimateInputs = [
        "John's Diner",
        "Email me at john@example.com",
        "I work from 9-5 daily",
        "The price is $19.99",
        "Call me at 555-123-4567",
        "Visit https://example.com",
        "My favorite color is blue",
      ];

      for (const input of legitimateInputs) {
        expect(preventSQLInjection(input)).toBe(false);
      }
    });

    it('should validate content and reject SQL injection attempts', async () => {
      app.use(express.json());
      app.use(validateContent);
      app.post('/test', (req, res) => {
        res.json({ success: true });
      });

      const maliciousData = {
        comment: "'; DROP TABLE users; --",
        name: "John Doe",
      };

      const response = await request(app)
        .post('/test')
        .send(maliciousData)
        .expect(400);

      expect(response.body.message).toBe('Invalid input detected');
    });

    it('should validate query parameters for SQL injection', async () => {
      app.use(validateContent);
      app.get('/test', (req, res) => {
        res.json({ success: true });
      });

      const response = await request(app)
        .get('/test')
        .query({ search: "'; DROP TABLE users; --" })
        .expect(400);

      expect(response.body.message).toBe('Invalid query parameters');
    });
  });

  describe('Rate Limiting', () => {
    it('should have appropriate rate limits configured', () => {
      // Test that rate limiting middleware is properly configured
      expect(authRateLimit).toBeDefined();
      expect(apiRateLimit).toBeDefined();
      
      // These would be tested in integration tests with actual requests
      // as unit testing rate limiting requires time-based testing
    });
  });

  describe('Role-Based Middleware', () => {
    it('should create role requirement middleware correctly', async () => {
      const middleware = requireRole(['admin', 'manager']);
      
      const mockReq = {
        isAuthenticated: () => true,
        user: { role: 'admin' },
      } as any;
      
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      
      const mockNext = jest.fn();

      // Should call next() for authorized role
      middleware(mockReq, mockRes, mockNext);
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should reject unauthorized roles', async () => {
      const middleware = requireRole(['admin', 'manager']);
      
      const mockReq = {
        isAuthenticated: () => true,
        user: { role: 'user' },
      } as any;
      
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      
      const mockNext = jest.fn();

      middleware(mockReq, mockRes, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Insufficient permissions' });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should require authentication', async () => {
      const middleware = requireRole(['admin']);
      
      const mockReq = {
        isAuthenticated: () => false,
      } as any;
      
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      
      const mockNext = jest.fn();

      middleware(mockReq, mockRes, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Authentication required' });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('Organization Access Validation', () => {
    it('should allow access to own organization', async () => {
      const middleware = validateOrganizationAccess('orgId');
      
      const mockReq = {
        isAuthenticated: () => true,
        user: { organizationId: 'org-123', role: 'user' },
        params: { orgId: 'org-123' },
      } as any;
      
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      
      const mockNext = jest.fn();

      middleware(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should deny access to other organizations for regular users', async () => {
      const middleware = validateOrganizationAccess('orgId');
      
      const mockReq = {
        isAuthenticated: () => true,
        user: { organizationId: 'org-123', role: 'user' },
        params: { orgId: 'org-456' },
      } as any;
      
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      
      const mockNext = jest.fn();

      middleware(mockReq, mockRes, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Access denied to this organization' });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should allow super admin to access any organization', async () => {
      const middleware = validateOrganizationAccess('orgId');
      
      const mockReq = {
        isAuthenticated: () => true,
        user: { organizationId: 'org-123', role: 'super_admin' },
        params: { orgId: 'org-456' },
      } as any;
      
      const mockRes = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      } as any;
      
      const mockNext = jest.fn();

      middleware(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });
  });

  describe('Validation Schemas', () => {
    it('should validate email addresses correctly', () => {
      const validEmails = [
        'user@example.com',
        'test.email@domain.co.uk',
        'user+tag@example.org',
        '123@456.com',
      ];

      const invalidEmails = [
        'invalid-email',
        '@example.com',
        'user@',
        'user..user@example.com',
        'user@.com',
        '',
      ];

      for (const email of validEmails) {
        expect(() => validateEmailSchema.parse(email)).not.toThrow();
      }

      for (const email of invalidEmails) {
        expect(() => validateEmailSchema.parse(email)).toThrow();
      }
    });

    it('should validate names correctly', () => {
      const validNames = [
        'John Doe',
        "O'Connor",
        'Jean-Pierre',
        'Mary Anne',
        'Smith',
      ];

      const invalidNames = [
        '', // Empty
        'John123', // Numbers
        'John@Doe', // Special characters
        'John<script>', // XSS attempt
        'A'.repeat(101), // Too long
      ];

      for (const name of validNames) {
        expect(() => validateNameSchema.parse(name)).not.toThrow();
      }

      for (const name of invalidNames) {
        expect(() => validateNameSchema.parse(name)).toThrow();
      }
    });

    it('should validate passwords correctly', () => {
      const validPasswords = [
        'password123',
        'verylongpassword',
        'P@ssw0rd!',
        'a'.repeat(50),
      ];

      const invalidPasswords = [
        'short', // Too short
        '', // Empty
        'a'.repeat(129), // Too long
      ];

      for (const password of validPasswords) {
        expect(() => validatePasswordSchema.parse(password)).not.toThrow();
      }

      for (const password of invalidPasswords) {
        expect(() => validatePasswordSchema.parse(password)).toThrow();
      }
    });
  });

  describe('Error Handling', () => {
    it('should handle validation errors gracefully', async () => {
      app.use(express.json());
      app.use((req, res, next) => {
        // Simulate validation error
        throw new Error('Validation failed');
      });
      app.use((err: any, req: any, res: any, next: any) => {
        res.status(500).json({ message: 'Internal server error' });
      });
      app.post('/test', (req, res) => {
        res.json({ success: true });
      });

      const response = await request(app)
        .post('/test')
        .send({ data: 'test' })
        .expect(500);

      expect(response.body.message).toBe('Internal server error');
    });

    it('should handle content validation errors', async () => {
      app.use(express.json());
      app.use(validateContent);
      app.use((err: any, req: any, res: any, next: any) => {
        res.status(400).json({ message: 'Content validation failed' });
      });
      app.post('/test', (req, res) => {
        res.json({ success: true });
      });

      // This should trigger the error handling in validateContent
      const response = await request(app)
        .post('/test')
        .send({ malicious: "'; DROP TABLE users; --" })
        .expect(400);

      expect(response.body.message).toBe('Invalid input detected');
    });
  });
});