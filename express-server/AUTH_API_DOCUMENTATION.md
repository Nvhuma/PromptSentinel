# JWT Authentication API Documentation

## Overview

This Express server implements JWT-based authentication with access and refresh tokens. The system includes role-based access control and secure password hashing.

## Authentication Flow

1. **Registration/Login**: User receives both access token (15 min) and refresh token (7 days)
2. **API Requests**: Include access token in Authorization header: `Bearer <access_token>`
3. **Token Refresh**: Use refresh token to get new access token when expired
4. **Logout**: Invalidates the session (optional, can be handled client-side)

## Environment Variables

```env
JWT_ACCESS_SECRET=your_super_secret_jwt_access_key_here
JWT_REFRESH_SECRET=your_super_secret_jwt_refresh_key_here
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d
BCRYPT_ROUNDS=10
```

## API Endpoints

### Public Endpoints

#### 1. Register New User
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123",
  "username": "johndoe"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "1",
      "email": "user@example.com",
      "username": "johndoe",
      "role": "user"
    },
    "tokens": {
      "accessToken": "eyJhbGciOiJIUzI1NiIs...",
      "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
    }
  }
}
```

#### 2. Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "1",
      "email": "user@example.com",
      "username": "johndoe",
      "role": "user"
    },
    "tokens": {
      "accessToken": "eyJhbGciOiJIUzI1NiIs...",
      "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
    }
  }
}
```

#### 3. Refresh Access Token
```http
POST /api/auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": "1",
      "email": "user@example.com",
      "username": "johndoe",
      "role": "user"
    }
  }
}
```

### Protected Endpoints (Require Authentication)

#### 4. Get Current User
```http
GET /api/auth/me
Authorization: Bearer <access_token>
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "1",
      "email": "user@example.com",
      "username": "johndoe",
      "role": "user"
    }
  }
}
```

#### 5. Logout
```http
POST /api/auth/logout
Authorization: Bearer <access_token>
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "message": "Logged out successfully"
  }
}
```

## Demo Users

The system comes with pre-seeded demo users:

1. **Admin User**
   - Email: `admin@example.com`
   - Password: `admin123`
   - Role: `admin`

2. **Regular User**
   - Email: `user@example.com`
   - Password: `user123`
   - Role: `user`

## Rate Limiting

Authentication endpoints are rate-limited to prevent brute force attacks:
- **Window**: 15 minutes
- **Max Requests**: 5 per window
- **Applies to**: `/register` and `/login` endpoints

## Error Responses

### 401 Unauthorized
```json
{
  "success": false,
  "error": {
    "message": "Invalid credentials"
  }
}
```

### 403 Forbidden
```json
{
  "success": false,
  "error": {
    "message": "Insufficient permissions"
  }
}
```

### 429 Too Many Requests
```json
{
  "success": false,
  "error": {
    "message": "Too many authentication attempts, please try again later"
  }
}
```

## Using Authentication in Routes

### Basic Authentication
```typescript
import { authenticate } from '../middleware/auth';

router.get('/protected', authenticate, (req, res) => {
  // req.user contains user info
  res.json({ userId: req.user.id });
});
```

### Role-Based Access Control
```typescript
import { authenticate, authorize } from '../middleware/auth';

// Only admins can access
router.get('/admin-only', 
  authenticate, 
  authorize('admin'), 
  (req, res) => {
    res.json({ message: 'Admin access granted' });
  }
);

// Multiple roles allowed
router.get('/manager-or-admin', 
  authenticate, 
  authorize('admin', 'manager'), 
  (req, res) => {
    res.json({ message: 'Access granted' });
  }
);
```

### Optional Authentication
```typescript
import { optionalAuth } from '../middleware/auth';

router.get('/public-or-private', optionalAuth, (req, res) => {
  if (req.user) {
    res.json({ message: `Hello ${req.user.email}` });
  } else {
    res.json({ message: 'Hello anonymous' });
  }
});
```

## Security Best Practices

1. **Store tokens securely** - Use httpOnly cookies or secure storage
2. **Use HTTPS** - Always transmit tokens over encrypted connections
3. **Rotate refresh tokens** - Consider implementing refresh token rotation
4. **Implement logout** - Clear tokens on logout
5. **Handle token expiry** - Implement automatic token refresh on the client
6. **Validate input** - All endpoints use express-validator for input validation

## Testing with cURL

### Register
```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123","username":"testuser"}'
```

### Login
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"admin123"}'
```

### Use Access Token
```bash
# Replace TOKEN with actual access token
curl -X GET http://localhost:3001/api/auth/me \
  -H "Authorization: Bearer TOKEN"
```

### Refresh Token
```bash
# Replace REFRESH_TOKEN with actual refresh token
curl -X POST http://localhost:3001/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken":"REFRESH_TOKEN"}'
```