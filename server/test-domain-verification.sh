#!/bin/bash

# Test script for domain verification endpoints

BASE_URL="http://localhost:5000/api/auth"

echo "=== Testing Domain Verification System ==="
echo ""

# First register a new company
TIMESTAMP=$(date +%s)
DOMAIN="verifytest$TIMESTAMP.com"
COMPANY_NAME="Verify Test $TIMESTAMP Inc"

echo "1. Registering new company..."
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

echo "Response: $REGISTER_RESPONSE" | head -100
echo ""

# Extract tokens and org ID
ORG_ID=$(echo "$REGISTER_RESPONSE" | grep -o '"id":"[^"]*' | head -1 | sed 's/"id":"//')
EMAIL_TOKEN=$(echo "$REGISTER_RESPONSE" | grep -o '"emailVerificationToken":"[^"]*' | sed 's/"emailVerificationToken":"//')
DNS_TOKEN=$(echo "$REGISTER_RESPONSE" | grep -o '"domainVerificationToken":"[^"]*' | sed 's/"domainVerificationToken":"//')

if [ -n "$ORG_ID" ]; then
  echo "✓ Registration successful!"
  echo "Organization ID: $ORG_ID"
  echo "Email token: $EMAIL_TOKEN"
  echo "DNS token: $DNS_TOKEN"
  echo ""
  
  # Test email verification
  if [ -n "$EMAIL_TOKEN" ]; then
    echo "2. Testing email verification..."
    EMAIL_VERIFY_RESPONSE=$(curl -s -X POST "$BASE_URL/verify-email/$EMAIL_TOKEN")
    echo "Response: $EMAIL_VERIFY_RESPONSE"
    echo ""
  fi
  
  # Get DNS instructions
  echo "3. Getting DNS verification instructions..."
  INSTRUCTIONS_RESPONSE=$(curl -s -X GET "$BASE_URL/verification-instructions?organizationId=$ORG_ID&domain=$DOMAIN")
  echo "Response: $INSTRUCTIONS_RESPONSE" | head -200
  echo ""
  
  # Test DNS verification (will fail as we can't actually set DNS records)
  echo "4. Testing DNS verification (expected to fail)..."
  DNS_VERIFY_RESPONSE=$(curl -s -X POST "$BASE_URL/verify-dns" \
    -H "Content-Type: application/json" \
    -d "{
      \"organizationId\": \"$ORG_ID\",
      \"domain\": \"$DOMAIN\"
    }")
  echo "Response: $DNS_VERIFY_RESPONSE"
  echo ""
fi

echo "=== Testing with real domain (example.com) ==="
echo ""

# Test with a real domain
echo "5. Testing DNS lookup with real domain..."
REAL_DNS_RESPONSE=$(curl -s -X POST "$BASE_URL/verify-dns" \
  -H "Content-Type: application/json" \
  -d '{
    "organizationId": "test-org-id",
    "domain": "example.com"
  }')
echo "Response: $REAL_DNS_RESPONSE"
echo ""

echo "=== Domain Verification Tests Completed ==="
echo ""
echo "Summary:"
echo "- Company registration creates both email and DNS verification tokens"
echo "- Email verification via /api/auth/verify-email/:token"
echo "- DNS instructions via /api/auth/verification-instructions"
echo "- DNS verification check via /api/auth/verify-dns"
echo "- Both methods update organization status to 'active'"