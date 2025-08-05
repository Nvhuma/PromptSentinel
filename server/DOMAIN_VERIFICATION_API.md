# Domain Verification API Documentation

## Overview

The domain verification system provides multiple methods for organizations to verify domain ownership after registration. Organizations can verify through email confirmation or DNS TXT record validation.

## Verification Methods

### 1. Email Verification (Fastest)

After registration, an email is sent to the admin with a verification link.

#### POST /api/auth/verify-email/:token

Verifies the organization using the email verification token.

**Parameters:**
- `token` (URL parameter): The email verification token

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "organization": {
      "id": "org-id",
      "name": "Acme Corporation",
      "domain": "acme.com",
      "status": "active"
    },
    "message": "Email verified successfully. Your organization is now active."
  }
}
```

### 2. DNS Verification (Most Secure)

Organizations can verify domain ownership by adding a TXT record to their DNS.

#### GET /api/auth/verification-instructions

Get detailed DNS verification instructions.

**Query Parameters:**
- `organizationId`: The organization ID
- `domain`: The domain to verify

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "method": "DNS TXT Record",
    "steps": [
      {
        "step": 1,
        "description": "Log in to your DNS provider",
        "details": "..."
      },
      {
        "step": 3,
        "description": "Configure the TXT record",
        "record": {
          "type": "TXT",
          "name": "@",
          "value": "promptsentinel-verify=abc123...",
          "ttl": "3600"
        }
      }
    ],
    "verificationString": "promptsentinel-verify=abc123...",
    "expiresAt": "2024-01-15T10:00:00Z",
    "alternativeMethods": [...]
  }
}
```

#### POST /api/auth/verify-dns

Check DNS records and verify domain ownership.

**Request Body:**
```json
{
  "organizationId": "org-id",
  "domain": "acme.com"
}
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "organization": {
      "id": "org-id",
      "name": "Acme Corporation",
      "domain": "acme.com",
      "status": "active"
    },
    "message": "Domain verified successfully via DNS",
    "dnsRecords": ["existing-txt-record", "promptsentinel-verify=abc123..."]
  }
}
```

**Error Response (400 Bad Request):**
```json
{
  "success": false,
  "error": {
    "message": "DNS verification failed. TXT record not found or incorrect.",
    "expectedValue": "promptsentinel-verify=abc123...",
    "foundRecords": ["existing-txt-record"],
    "hint": "Make sure the TXT record has propagated. DNS changes can take up to 48 hours."
  }
}
```

## Complete Registration Flow

1. **Company Registration**
   ```bash
   curl -X POST http://localhost:5000/api/auth/register-company \
     -H "Content-Type: application/json" \
     -d '{
       "company": {
         "name": "Acme Corporation",
         "domain": "acme.com",
         "industry": "Technology",
         "size": "medium"
       },
       "admin": {
         "firstName": "John",
         "lastName": "Doe",
         "email": "john@acme.com",
         "password": "SecurePass123!"
       }
     }'
   ```

   Response includes both `emailVerificationToken` and `domainVerificationToken`.

2. **Option A: Email Verification**
   ```bash
   # Click link in email or use:
   curl -X POST http://localhost:5000/api/auth/verify-email/[EMAIL_TOKEN]
   ```

3. **Option B: DNS Verification**
   ```bash
   # Get instructions
   curl "http://localhost:5000/api/auth/verification-instructions?organizationId=[ORG_ID]&domain=acme.com"
   
   # Add TXT record to DNS, then verify
   curl -X POST http://localhost:5000/api/auth/verify-dns \
     -H "Content-Type: application/json" \
     -d '{
       "organizationId": "[ORG_ID]",
       "domain": "acme.com"
     }'
   ```

## Testing Script

Use the provided test script to test all verification endpoints:

```bash
./test-domain-verification.sh
```

## DNS Configuration Examples

### Cloudflare
1. Go to DNS settings
2. Add record:
   - Type: TXT
   - Name: @ (root domain)
   - Content: promptsentinel-verify=your-token
   - TTL: Auto

### GoDaddy
1. Go to DNS Management
2. Add → TXT
   - Host: @
   - TXT Value: promptsentinel-verify=your-token
   - TTL: 600 seconds

### Route53 (AWS)
1. Go to Hosted zones
2. Create record:
   - Record name: (leave empty for root)
   - Record type: TXT
   - Value: "promptsentinel-verify=your-token"
   - TTL: 300

## Security Notes

1. **Token Expiration**: 
   - Email tokens expire in 24 hours
   - DNS tokens expire in 7 days

2. **One-Time Use**: Tokens cannot be reused after successful verification

3. **Domain Normalization**: Domains are normalized (lowercase, no protocol) for consistency

4. **DNS Propagation**: DNS changes can take up to 48 hours to propagate globally

5. **Multiple Attempts**: DNS verification can be attempted multiple times until the token expires