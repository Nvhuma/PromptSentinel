#!/bin/bash

# Test script for company registration endpoint

BASE_URL="http://localhost:3001/api/auth"

echo "=== Testing Company Registration System ==="
echo ""

# Generate unique test data
TIMESTAMP=$(date +%s)
DOMAIN="testcompany$TIMESTAMP.com"
COMPANY_NAME="Test Company $TIMESTAMP Inc"

echo "1. Testing successful company registration..."
echo "   Domain: $DOMAIN"
echo ""

REGISTER_RESPONSE=$(curl -s -X POST "$BASE_URL/register-company" \
  -H "Content-Type: application/json" \
  -d "{
    \"company\": {
      \"name\": \"$COMPANY_NAME\",
      \"domain\": \"$DOMAIN\",
      \"industry\": \"Technology\",
      \"size\": \"medium\"
    },
    \"admin\": {
      \"firstName\": \"Test\",
      \"lastName\": \"Admin\",
      \"email\": \"admin@$DOMAIN\",
      \"password\": \"SecurePass123!\"
    }
  }")

echo "Response: $REGISTER_RESPONSE"
echo ""

# Extract verification token
VERIFICATION_TOKEN=$(echo "$REGISTER_RESPONSE" | grep -o '"verificationToken":"[^"]*' | sed 's/"verificationToken":"//')

if [ -n "$VERIFICATION_TOKEN" ]; then
  echo "✓ Registration successful!"
  echo "Verification token: $VERIFICATION_TOKEN"
  echo ""
  
  # Test domain verification
  echo "2. Testing domain verification..."
  VERIFY_RESPONSE=$(curl -s -X POST "$BASE_URL/verify-domain" \
    -H "Content-Type: application/json" \
    -d "{\"token\": \"$VERIFICATION_TOKEN\"}")
  
  echo "Response: $VERIFY_RESPONSE"
  echo ""
fi

# Test validation errors
echo "3. Testing validation errors..."

# Test email domain mismatch
echo "   a) Email domain mismatch..."
MISMATCH_RESPONSE=$(curl -s -X POST "$BASE_URL/register-company" \
  -H "Content-Type: application/json" \
  -d '{
    "company": {
      "name": "Another Company",
      "domain": "company.com",
      "industry": "Finance",
      "size": "large"
    },
    "admin": {
      "firstName": "John",
      "lastName": "Doe",
      "email": "john@wrongdomain.com",
      "password": "SecurePass123!"
    }
  }')

echo "   Response: $MISMATCH_RESPONSE"
echo ""

# Test weak password
echo "   b) Weak password..."
WEAK_PASS_RESPONSE=$(curl -s -X POST "$BASE_URL/register-company" \
  -H "Content-Type: application/json" \
  -d "{
    \"company\": {
      \"name\": \"Weak Pass Company\",
      \"domain\": \"weakpass.com\",
      \"industry\": \"Retail\",
      \"size\": \"small\"
    },
    \"admin\": {
      \"firstName\": \"Jane\",
      \"lastName\": \"Smith\",
      \"email\": \"jane@weakpass.com\",
      \"password\": \"weak\"
    }
  }")

echo "   Response: $WEAK_PASS_RESPONSE"
echo ""

# Test invalid domain format
echo "   c) Invalid domain format..."
INVALID_DOMAIN_RESPONSE=$(curl -s -X POST "$BASE_URL/register-company" \
  -H "Content-Type: application/json" \
  -d '{
    "company": {
      "name": "Invalid Domain Co",
      "domain": "not-a-valid-domain",
      "industry": "Services",
      "size": "enterprise"
    },
    "admin": {
      "firstName": "Alice",
      "lastName": "Johnson",
      "email": "alice@not-a-valid-domain",
      "password": "ValidPass123!"
    }
  }')

echo "   Response: $INVALID_DOMAIN_RESPONSE"
echo ""

# Test duplicate registration
echo "4. Testing duplicate registration (should fail)..."
DUPLICATE_RESPONSE=$(curl -s -X POST "$BASE_URL/register-company" \
  -H "Content-Type: application/json" \
  -d "{
    \"company\": {
      \"name\": \"$COMPANY_NAME\",
      \"domain\": \"$DOMAIN\",
      \"industry\": \"Technology\",
      \"size\": \"medium\"
    },
    \"admin\": {
      \"firstName\": \"Another\",
      \"lastName\": \"Admin\",
      \"email\": \"another@$DOMAIN\",
      \"password\": \"AnotherPass123!\"
    }
  }")

echo "Response: $DUPLICATE_RESPONSE"
echo ""

echo "=== Company Registration Tests Completed ==="
echo ""
echo "Summary:"
echo "- Company registration creates organization with 'pending_verification' status"
echo "- Admin email must match company domain"
echo "- Password must meet strength requirements"
echo "- Domain verification changes status to 'active'"
echo "- Duplicate domains are prevented"
echo ""
echo "Password requirements:"
echo "- Minimum 8 characters"
echo "- At least one uppercase letter"
echo "- At least one lowercase letter"
echo "- At least one number"
echo "- At least one special character"