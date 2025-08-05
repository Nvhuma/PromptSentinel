# User Invitation API Documentation

This document describes the user invitation endpoints for PromptSentinel.

## Overview

The invitation system allows organization administrators and managers to invite new users to join their organization. Users receive an email with a unique invitation token that they can use to create their account.

## Endpoints

### 1. Send Invitation

**Endpoint:** `POST /api/users/invite`

**Authentication:** Required (super_admin, security_admin, or team_manager roles)

**Request Body:**
```json
{
  "email": "john.doe@company.com",
  "firstName": "John",
  "lastName": "Doe",
  "role": "standard_employee", // or "super_admin", "team_manager"
  "department": "Engineering" // optional
}
```

**Validation Rules:**
- Email domain must match the organization's verified domain
- Email must not already exist in the system
- No pending invitation can exist for the same email
- Password must be minimum 8 characters with uppercase, lowercase, number, and special character

**Response:**
```json
{
  "success": true,
  "data": {
    "invitation": {
      "id": "uuid",
      "email": "john.doe@company.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "standard_employee",
      "expiresAt": "2025-08-12T15:00:00Z",
      "status": "pending"
    },
    "message": "Invitation sent successfully"
  }
}
```

**Error Responses:**
- 400: Email domain doesn't match organization domain
- 409: User already exists or invitation already sent
- 401: Unauthorized
- 500: Server error

### 2. Validate Invitation

**Endpoint:** `GET /api/invitations/validate/:token`

**Authentication:** Not required (public endpoint)

**Response:**
```json
{
  "success": true,
  "data": {
    "email": "john.doe@company.com",
    "firstName": "John",
    "lastName": "Doe",
    "organizationName": "Acme Corp",
    "role": "standard_employee",
    "department": "Engineering",
    "valid": true
  }
}
```

**Error Responses:**
- 404: Invalid invitation token
- 400: Invitation has expired or already accepted
- 500: Server error

### 3. Accept Invitation

**Endpoint:** `POST /api/invitations/accept/:token`

**Authentication:** Not required (public endpoint)

**Request Body:**
```json
{
  "password": "SecurePass123!"
}
```

**Password Requirements:**
- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one special character (@$!%*?&)

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "john.doe@company.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "standard_employee",
      "organizationId": "org-uuid"
    },
    "message": "Account created successfully. You can now log in."
  }
}
```

**Error Responses:**
- 404: Invalid invitation token
- 400: Invitation expired, already accepted, or password validation failed
- 500: Server error

## Invitation Flow

1. **Admin sends invitation**
   - Admin with appropriate role calls `/api/users/invite`
   - System validates email domain matches organization
   - Creates invitation record with 7-day expiry
   - Sends email with invitation link

2. **User receives email**
   - Email contains link with invitation token
   - Link format: `https://app.promptsentinel.com/accept-invitation/{token}`

3. **User validates invitation**
   - Frontend calls `/api/invitations/validate/:token`
   - Shows invitation details and password form

4. **User accepts invitation**
   - User sets password meeting security requirements
   - Frontend calls `/api/invitations/accept/:token`
   - System creates user account
   - Invitation marked as accepted
   - User can now log in with email and password

## Security Considerations

- Invitation tokens are cryptographically secure random strings
- Tokens expire after 7 days
- Tokens are single-use (cannot be reused after acceptance)
- Email domain validation ensures users can only join their organization
- Password strength requirements enforced
- CSRF protection on invitation sending endpoint

## Testing

Use the provided test scripts:
- `server/test-invitation-simple.sh` - Tests validation and acceptance endpoints
- `server/test-user-invitations.sh` - Full flow test with authentication

## Email Template

The invitation email includes:
- Welcome message with organization name
- Inviter's name
- Link to accept invitation
- Token expiry information
- Instructions for setting up account