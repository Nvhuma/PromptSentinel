# API Rate Limiting Best Practices

## Understanding API Limits

Most API providers implement rate limits to ensure fair usage and prevent abuse. Common types include:

1. **Requests Per Minute (RPM)** - Maximum number of API calls per minute
2. **Tokens Per Minute (TPM)** - For AI APIs, limits on tokens processed
3. **Daily Quotas** - Total requests allowed in a 24-hour period
4. **Concurrent Requests** - Maximum simultaneous API calls

## Implementation Strategies

### 1. Client-Side Rate Limiting

Implement rate limiting before making API calls:

```typescript
// Example using the rate limiter service
import { trackApiUsage } from './services/apiRateLimiter';

app.post('/api/ai/generate', 
  trackApiUsage('openai'), // Rate limit middleware
  async (req, res) => {
    // Your API call logic
  }
);
```

### 2. Retry Logic with Exponential Backoff

Handle rate limit errors gracefully:

```typescript
import { retryWithBackoff } from './services/apiRateLimiter';

const result = await retryWithBackoff(async () => {
  return await openai.chat.completions.create({
    model: "gpt-3.5-turbo",
    messages: [{ role: "user", content: "Hello" }]
  });
}, 3, 1000);
```

### 3. Circuit Breaker Pattern

Prevent cascading failures when APIs are down:

```typescript
import { circuitBreaker } from './services/apiRateLimiter';

try {
  const result = await circuitBreaker.execute('openai', async () => {
    return await makeApiCall();
  });
} catch (error) {
  // Handle circuit open or API failure
}
```

### 4. Usage Monitoring

Track API usage to stay within limits:

```typescript
import { usageTracker } from './services/apiRateLimiter';

// Track usage
usageTracker.track(userId, 'openai', tokensUsed);

// Check usage
const currentUsage = usageTracker.getUsage(userId, 'openai');
```

## API-Specific Limits (as of 2024)

### OpenAI
- **Free Tier**: 3 RPM, 40,000 TPM
- **Tier 1**: 3,500 RPM, 60,000 TPM
- **Tier 2**: 5,000 RPM, 80,000 TPM

### Anthropic (Claude)
- **Free Tier**: 5 RPM, 25,000 TPM
- **Tier 1**: 50 RPM, 40,000 TPM
- **Tier 2**: 1,000 RPM, 100,000 TPM

### Google (Gemini)
- **Free**: 60 RPM, 1,000 requests/day
- **Pay-as-you-go**: 360 RPM, no daily limit

## Best Practices

1. **Cache Responses**
   - Store API responses to reduce repeated calls
   - Implement TTL (time-to-live) for cache entries

2. **Batch Requests**
   - Combine multiple operations into single API calls
   - Use bulk endpoints when available

3. **Implement Queuing**
   - Queue requests during high traffic
   - Process them within rate limits

4. **User-Level Limits**
   - Implement per-user rate limits
   - Distribute API quota fairly among users

5. **Monitor and Alert**
   - Set up monitoring for API usage
   - Alert when approaching limits
   - Track usage patterns

6. **Graceful Degradation**
   - Provide fallback options when rate limited
   - Show meaningful error messages to users
   - Queue requests for later processing

## Error Handling

Always handle rate limit errors properly:

```typescript
try {
  const response = await apiCall();
} catch (error) {
  if (error.response?.status === 429) {
    // Rate limited
    const retryAfter = error.response.headers['retry-after'];
    return res.status(429).json({
      error: 'Rate limit exceeded',
      retryAfter: retryAfter || 60,
      message: 'Please try again later'
    });
  }
  // Handle other errors
}
```

## Environment Variables

Set up rate limits in your environment:

```bash
# API Rate Limits
OPENAI_RPM_LIMIT=3500
OPENAI_TPM_LIMIT=60000
ANTHROPIC_RPM_LIMIT=50
GOOGLE_DAILY_QUOTA=1000

# Circuit Breaker Settings
API_FAILURE_THRESHOLD=5
API_RESET_TIMEOUT=60000
```

## Database Storage

Consider storing API usage in your database:

```sql
CREATE TABLE api_usage (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(255),
  api_name VARCHAR(50),
  endpoint VARCHAR(255),
  tokens_used INTEGER,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  response_time_ms INTEGER,
  status_code INTEGER
);

-- Index for efficient queries
CREATE INDEX idx_api_usage_user_timestamp 
ON api_usage(user_id, api_name, timestamp);
```

## Testing Rate Limits

Test your rate limiting implementation:

```bash
# Test script to verify rate limiting
for i in {1..10}; do
  curl -X POST http://localhost:5000/api/ai/generate \
    -H "Content-Type: application/json" \
    -d '{"prompt": "Test"}' &
done
wait
```

Remember: Always check your API provider's documentation for the latest rate limits and best practices, as these can change over time.