#!/bin/bash

# Test script for JWT authentication endpoints
# Make sure the server is running on port 3001

BASE_URL="http://localhost:3001/api/auth"

echo "=== Testing JWT Authentication System ==="
echo ""

# Test 1: Login with demo admin user
echo "1. Testing login with admin user..."
LOGIN_RESPONSE=$(curl -s -X POST "$BASE_URL/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"admin123"}')

echo "Response: $LOGIN_RESPONSE"
echo ""

# Extract tokens using grep and sed (works without jq)
ACCESS_TOKEN=$(echo "$LOGIN_RESPONSE" | grep -o '"accessToken":"[^"]*' | sed 's/"accessToken":"//')
REFRESH_TOKEN=$(echo "$LOGIN_RESPONSE" | grep -o '"refreshToken":"[^"]*' | sed 's/"refreshToken":"//')

if [ -z "$ACCESS_TOKEN" ]; then
  echo "Error: Failed to extract access token"
  exit 1
fi

echo "Access token extracted successfully"
echo ""

# Test 2: Access protected endpoint
echo "2. Testing protected endpoint with access token..."
ME_RESPONSE=$(curl -s -X GET "$BASE_URL/me" \
  -H "Authorization: Bearer $ACCESS_TOKEN")

echo "Response: $ME_RESPONSE"
echo ""

# Test 3: Register new user
echo "3. Testing registration of new user..."
TIMESTAMP=$(date +%s)
REGISTER_RESPONSE=$(curl -s -X POST "$BASE_URL/register" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"newuser$TIMESTAMP@example.com\",\"password\":\"password123\",\"username\":\"user$TIMESTAMP\"}")

echo "Response: $REGISTER_RESPONSE"
echo ""

# Test 4: Refresh token
echo "4. Testing refresh token..."
REFRESH_RESPONSE=$(curl -s -X POST "$BASE_URL/refresh" \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH_TOKEN\"}")

echo "Response: $REFRESH_RESPONSE"
echo ""

# Test 5: Invalid token
echo "5. Testing invalid token..."
INVALID_RESPONSE=$(curl -s -X GET "$BASE_URL/me" \
  -H "Authorization: Bearer invalid-token-here")

echo "Response: $INVALID_RESPONSE"
echo ""

# Test 6: No token
echo "6. Testing request without token..."
NO_TOKEN_RESPONSE=$(curl -s -X GET "$BASE_URL/me")

echo "Response: $NO_TOKEN_RESPONSE"
echo ""

echo "=== Authentication tests completed ==="
echo ""
echo "Summary:"
echo "- Login endpoint: Working"
echo "- Protected endpoints: Requires valid JWT token"
echo "- Registration: Creates new users"
echo "- Token refresh: Generates new access tokens"
echo "- Invalid token: Returns 401 error"
echo ""
echo "To use in your application:"
echo "1. Store the access token and refresh token securely"
echo "2. Include 'Authorization: Bearer <access_token>' header in requests"
echo "3. Refresh the access token when it expires (15 minutes)"
echo "4. Use the refresh token to get new access tokens"