import { Request, Response } from 'express';
import { 
  trackApiUsage, 
  retryWithBackoff, 
  circuitBreaker, 
  usageTracker 
} from '../services/apiRateLimiter';

// Example 1: Basic rate limiting for OpenAI
export const openAIExample = async (req: Request, res: Response) => {
  try {
    // This would be your actual OpenAI call
    const result = await retryWithBackoff(async () => {
      // Simulate API call
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [{ role: 'user', content: req.body.prompt }]
        })
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      return response.json();
    });

    // Track usage
    const tokensUsed = result.usage?.total_tokens || 0;
    usageTracker.track(req.user?.id || 'anonymous', 'openai', tokensUsed);

    res.json({ success: true, data: result });
  } catch (error: any) {
    if (error.message.includes('Rate limit')) {
      res.status(429).json({
        error: 'Rate limit exceeded',
        message: 'Too many requests. Please try again later.',
        retryAfter: 60
      });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
};

// Example 2: Using circuit breaker for resilience
export const resilientApiCall = async (req: Request, res: Response) => {
  try {
    const result = await circuitBreaker.execute('external-api', async () => {
      // Your external API call here
      const response = await fetch('https://api.example.com/data');
      if (!response.ok) throw new Error('API failed');
      return response.json();
    });

    res.json({ success: true, data: result });
  } catch (error: any) {
    if (error.message.includes('Circuit breaker open')) {
      res.status(503).json({
        error: 'Service temporarily unavailable',
        message: 'The external service is experiencing issues. Please try again later.'
      });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
};

// Example 3: Check remaining quota before making expensive calls
export const checkQuotaBeforeCall = async (req: Request, res: Response) => {
  const userId = req.user?.id || 'anonymous';
  const currentUsage = usageTracker.getUsage(userId, 'openai') as number;
  const dailyLimit = 100000; // Your daily token limit

  if (currentUsage >= dailyLimit) {
    return res.status(429).json({
      error: 'Daily quota exceeded',
      message: 'You have reached your daily API usage limit.',
      currentUsage,
      limit: dailyLimit,
      resetTime: new Date(new Date().setHours(24, 0, 0, 0)).toISOString()
    });
  }

  // Proceed with API call
  // ... your API logic here

  res.json({ 
    success: true, 
    quotaRemaining: dailyLimit - currentUsage 
  });
};

// Example 4: Implementing a queue for rate-limited requests
class ApiRequestQueue {
  private queue: Array<() => Promise<any>> = [];
  private processing = false;
  private requestsPerMinute = 60;

  async add<T>(request: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push(async () => {
        try {
          const result = await request();
          resolve(result);
        } catch (error) {
          reject(error);
        }
      });

      if (!this.processing) {
        this.process();
      }
    });
  }

  private async process() {
    this.processing = true;
    const delay = 60000 / this.requestsPerMinute; // ms between requests

    while (this.queue.length > 0) {
      const request = this.queue.shift();
      if (request) {
        await request();
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    this.processing = false;
  }
}

// Usage
const apiQueue = new ApiRequestQueue();

export const queuedApiCall = async (req: Request, res: Response) => {
  try {
    const result = await apiQueue.add(async () => {
      // Your API call here
      return { data: 'API response' };
    });

    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};