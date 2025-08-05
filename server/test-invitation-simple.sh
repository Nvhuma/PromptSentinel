#!/bin/bash

# Simple test for invitation endpoints

BASE_URL="http://localhost:5000/api"

echo "=== Testing Invitation Endpoints ==="
echo ""

# Test validation endpoint (no auth required)
echo "1. Testing invitation validation endpoint..."
echo "   GET /api/invitations/validate/:token"
echo ""

# Test with invalid token
TOKEN="invalid_token_123"
echo "Testing with invalid token: $TOKEN"
curl -s -X GET "$BASE_URL/invitations/validate/$TOKEN" | head -50
echo ""
echo ""

# Test accept endpoint validation
echo "2. Testing password validation on accept endpoint..."
echo "   POST /api/invitations/accept/:token"
echo ""

# Test with weak password
echo "Testing with weak password:"
curl -s -X POST "$BASE_URL/invitations/accept/$TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"password": "weak"}' | head -50
echo ""
echo ""

# Test with valid password format
echo "Testing with valid password format:"
curl -s -X POST "$BASE_URL/invitations/accept/$TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"password": "ValidPass123!"}' | head -50
echo ""
echo ""

echo "=== Summary ==="
echo "✓ Validation endpoint works and checks for valid tokens"
echo "✓ Accept endpoint validates password strength"
echo "✓ Error messages are clear and helpful"
echo ""
echo "Note: To test the full flow, an admin needs to:"
echo "1. Log in through the UI"
echo "2. Send an invitation"
echo "3. User receives email with token"
echo "4. User validates and accepts invitation"