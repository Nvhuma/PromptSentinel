import { Request, Response, NextFunction } from 'express';
import { RateLimiterMemory, RateLimiterRedis } from 'rate-limiter-flexible';
import Redis from 'ioredis';

// Rate limiter configurations for different API providers
const apiLimitConfigs: Record<string, Record<string, { points: number; duration: number }>> = {
  openai: {
    requests: {
      points: 3500, // RPM (requests per minute) for tier 1
      duration: 60, // per 60 seconds
    },
    tokens: {
      points: 60000, // TPM (tokens per minute) for tier 1
      duration: 60,
    }
  },
  anthropic: {
    requests: {
      points: 50,
      duration: 60,
    },
    tokens: {
      points: 40000,
      duration: 60,
    }
  },
  google: {
    requests: {
      points: 60,
      duration: 60,
    },
    quota: {
      points: 1000, // Daily quota
      duration: 86400, // 24 hours
    }
  }
};

// In-memory rate limiter (for development)
const memoryLimiters = new Map();

// Create rate limiter for specific API
export function createApiRateLimiter(apiName: string, limitType: string = 'requests') {
  const config = apiLimitConfigs[apiName]?.[limitType];
  if (!config) {
    throw new Error(`No rate limit config found for ${apiName} ${limitType}`);
  }

  const key = `${apiName}-${limitType}`;
  
  if (!memoryLimiters.has(key)) {
    memoryLimiters.set(key, new RateLimiterMemory({
      points: config.points,
      duration: config.duration,
      keyPrefix: key,
    }));
  }
  
  return memoryLimiters.get(key);
}

// Middleware to track API usage
export function trackApiUsage(apiName: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const limiter = createApiRateLimiter(apiName);
    const key = req.user?.id || req.ip;
    
    try {
      await limiter.consume(key, 1);
      
      // Add rate limit headers
      const rateLimiterRes = await limiter.get(key);
      if (rateLimiterRes) {
        res.setHeader('X-RateLimit-Limit', limiter.points);
        res.setHeader('X-RateLimit-Remaining', rateLimiterRes.remainingPoints);
        res.setHeader('X-RateLimit-Reset', new Date(Date.now() + rateLimiterRes.msBeforeNext).toISOString());
      }
      
      next();
    } catch (rateLimiterRes: any) {
      res.status(429).json({
        error: 'Rate limit exceeded',
        message: `Too many requests to ${apiName} API`,
        retryAfter: Math.round(rateLimiterRes.msBeforeNext / 1000) || 60,
        limit: limiter.points,
        windowMs: limiter.duration * 1000
      });
    }
  };
}

// Circuit breaker pattern for API failures
class ApiCircuitBreaker {
  private failures: Map<string, number> = new Map();
  private lastFailureTime: Map<string, number> = new Map();
  private circuitOpen: Map<string, boolean> = new Map();
  
  constructor(
    private failureThreshold: number = 5,
    private resetTimeout: number = 60000 // 1 minute
  ) {}
  
  async execute<T>(apiName: string, operation: () => Promise<T>): Promise<T> {
    // Check if circuit is open
    if (this.isCircuitOpen(apiName)) {
      throw new Error(`Circuit breaker open for ${apiName}. API temporarily unavailable.`);
    }
    
    try {
      const result = await operation();
      this.onSuccess(apiName);
      return result;
    } catch (error) {
      this.onFailure(apiName);
      throw error;
    }
  }
  
  private isCircuitOpen(apiName: string): boolean {
    if (!this.circuitOpen.get(apiName)) return false;
    
    const lastFailure = this.lastFailureTime.get(apiName) || 0;
    if (Date.now() - lastFailure > this.resetTimeout) {
      this.reset(apiName);
      return false;
    }
    
    return true;
  }
  
  private onSuccess(apiName: string) {
    this.failures.delete(apiName);
    this.circuitOpen.set(apiName, false);
  }
  
  private onFailure(apiName: string) {
    const failures = (this.failures.get(apiName) || 0) + 1;
    this.failures.set(apiName, failures);
    this.lastFailureTime.set(apiName, Date.now());
    
    if (failures >= this.failureThreshold) {
      this.circuitOpen.set(apiName, true);
      console.error(`Circuit breaker opened for ${apiName} after ${failures} failures`);
    }
  }
  
  private reset(apiName: string) {
    this.failures.delete(apiName);
    this.circuitOpen.set(apiName, false);
    this.lastFailureTime.delete(apiName);
  }
}

// Usage tracker to monitor API consumption
export class ApiUsageTracker {
  private usage: Map<string, Map<string, number>> = new Map();
  
  track(userId: string, apiName: string, amount: number = 1) {
    if (!this.usage.has(userId)) {
      this.usage.set(userId, new Map());
    }
    
    const userUsage = this.usage.get(userId)!;
    const current = userUsage.get(apiName) || 0;
    userUsage.set(apiName, current + amount);
  }
  
  getUsage(userId: string, apiName?: string): number | Map<string, number> {
    const userUsage = this.usage.get(userId);
    if (!userUsage) return apiName ? 0 : new Map();
    
    if (apiName) {
      return userUsage.get(apiName) || 0;
    }
    
    return userUsage;
  }
  
  reset(userId?: string, apiName?: string) {
    if (userId && apiName) {
      this.usage.get(userId)?.delete(apiName);
    } else if (userId) {
      this.usage.delete(userId);
    } else {
      this.usage.clear();
    }
  }
}

// Exponential backoff for retries
export async function retryWithBackoff<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 1000
): Promise<T> {
  let lastError: any;
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await operation();
    } catch (error: any) {
      lastError = error;
      
      // Check if it's a rate limit error
      if (error.response?.status === 429) {
        const retryAfter = error.response.headers['retry-after'];
        const delay = retryAfter ? parseInt(retryAfter) * 1000 : initialDelay * Math.pow(2, i);
        
        console.log(`Rate limited. Retrying after ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else if (i < maxRetries - 1) {
        // Regular exponential backoff for other errors
        const delay = initialDelay * Math.pow(2, i);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError;
}

// Export instances
export const circuitBreaker = new ApiCircuitBreaker();
export const usageTracker = new ApiUsageTracker();