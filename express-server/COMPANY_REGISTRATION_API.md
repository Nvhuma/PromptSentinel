# Company Registration API Documentation

## Overview

The company registration endpoint allows organizations to register on the platform with a corporate admin account. The system validates email domains, enforces strong passwords, and implements domain verification for security.

## Endpoint: Register Company

### POST /api/auth/register-company

Registers a new company with an admin user account.

#### Request Body

```json
{
  "company": {
    "name": "Acme Corporation",
    "domain": "acme.com",
    "industry": "Technology",
    "size": "medium"
  },
  "admin": {
    "firstName": "John",
    "lastName": "Doe",
    "email": "john.doe@acme.com",
    "password": "SecurePass123!"
  }
}
```

#### Field Requirements

**Company Fields:**
- `name` (string, 2-100 chars): Company legal name
- `domain` (string): Company domain (e.g., "acme.com")
- `industry` (string, 2-50 chars): Industry sector
- `size` (string): One of: "small", "medium", "large", "enterprise"

**Admin Fields:**
- `firstName` (string, 1-50 chars): Admin's first name
- `lastName` (string, 1-50 chars): Admin's last name
- `email` (string): Must match company domain
- `password` (string): Must meet password requirements

#### Password Requirements

The password must contain:
- Minimum 8 characters
- At least one uppercase letter (A-Z)
- At least one lowercase letter (a-z)
- At least one number (0-9)
- At least one special character (!@#$%^&*()_+-=[]{}|;':"\\,.<>/?)

#### Success Response (201 Created)

```json
{
  "success": true,
  "data": {
    "organization": {
      "id": "1",
      "name": "Acme Corporation",
      "domain": "acme.com",
      "status": "pending_verification"
    },
    "admin": {
      "id": "1",
      "email": "john.doe@acme.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "super_admin"
    },
    "verificationToken": "a1b2c3d4e5f6...",
    "nextSteps": [
      "Add a TXT record to your DNS: promptsentinel-verify=a1b2c3d4e5f6...",
      "The record should be added to your root domain",
      "Verification will be completed within 24 hours",
      "You can check verification status using the /api/auth/verify-domain endpoint",
      "Once verified, you can invite team members and configure policies"
    ]
  }
}
```

#### Error Responses

##### 400 Bad Request - Validation Error

```json
{
  "success": false,
  "errors": [
    {
      "type": "field",
      "msg": "Invalid domain format",
      "path": "company.domain",
      "location": "body"
    }
  ]
}
```

##### 400 Bad Request - Password Strength

```json
{
  "success": false,
  "error": {
    "message": "Password does not meet requirements: Password must contain at least one uppercase letter, Password must contain at least one special character"
  }
}
```

##### 400 Bad Request - Domain Mismatch

```json
{
  "success": false,
  "error": {
    "message": "Email domain must match company domain (acme.com)"
  }
}
```

##### 409 Conflict - Already Exists

```json
{
  "success": false,
  "error": {
    "message": "An organization with this domain already exists"
  }
}
```

## Domain Verification

### POST /api/auth/verify-domain

Verifies domain ownership using the provided token.

#### Request Body

```json
{
  "token": "a1b2c3d4e5f6..."
}
```

#### Success Response (200 OK)

```json
{
  "success": true,
  "data": {
    "organization": {
      "id": "1",
      "name": "Acme Corporation",
      "domain": "acme.com",
      "status": "active",
      "verified": true
    },
    "message": "Domain verified successfully"
  }
}
```

## Testing the Endpoint

### Using cURL

```bash
# Register a company
curl -X POST http://localhost:3001/api/auth/register-company \
  -H "Content-Type: application/json" \
  -d '{
    "company": {
      "name": "Test Company Inc",
      "domain": "testcompany.com",
      "industry": "Technology",
      "size": "medium"
    },
    "admin": {
      "firstName": "Jane",
      "lastName": "Smith",
      "email": "jane.smith@testcompany.com",
      "password": "TestPass123!"
    }
  }'

# Verify domain
curl -X POST http://localhost:3001/api/auth/verify-domain \
  -H "Content-Type: application/json" \
  -d '{
    "token": "your-verification-token-here"
  }'
```

### Test Script

```bash
#!/bin/bash

# Test company registration
echo "Testing company registration..."

# Generate unique domain
TIMESTAMP=$(date +%s)
DOMAIN="company$TIMESTAMP.com"

RESPONSE=$(curl -s -X POST http://localhost:3001/api/auth/register-company \
  -H "Content-Type: application/json" \
  -d "{
    \"company\": {
      \"name\": \"Test Company $TIMESTAMP\",
      \"domain\": \"$DOMAIN\",
      \"industry\": \"Technology\",
      \"size\": \"medium\"
    },
    \"admin\": {
      \"firstName\": \"Test\",
      \"lastName\": \"Admin\",
      \"email\": \"admin@$DOMAIN\",
      \"password\": \"TestPass123!\"
    }
  }")

echo "Response: $RESPONSE"

# Extract verification token
TOKEN=$(echo "$RESPONSE" | grep -o '"verificationToken":"[^"]*' | sed 's/"verificationToken":"//')

if [ -n "$TOKEN" ]; then
  echo "Verification token: $TOKEN"
  
  # Test domain verification
  echo ""
  echo "Testing domain verification..."
  
  VERIFY_RESPONSE=$(curl -s -X POST http://localhost:3001/api/auth/verify-domain \
    -H "Content-Type: application/json" \
    -d "{\"token\": \"$TOKEN\"}")
  
  echo "Verification response: $VERIFY_RESPONSE"
fi
```

## Implementation Notes

1. **Email Domain Validation**: The system validates that the admin's email domain matches the company domain
2. **Password Strength**: Strong password requirements are enforced server-side
3. **Domain Normalization**: Domains are normalized (lowercase, remove protocols) for consistency
4. **Verification Token**: 256-bit random token valid for 24 hours
5. **Rate Limiting**: Registration endpoint is rate-limited to prevent abuse
6. **Role Assignment**: The first admin user gets the "super_admin" role automatically

## Security Considerations

1. Always use HTTPS in production
2. Implement DNS validation for domain verification in production
3. Consider implementing CAPTCHA for registration
4. Log all registration attempts for security auditing
5. Implement email verification in addition to domain verification
6. Store verification tokens securely and expire them after use