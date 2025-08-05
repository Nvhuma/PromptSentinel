import jwt from 'jsonwebtoken';
import { AppError } from '../middleware/errorHandler';
import logger from '../utils/logger';

interface TokenPayload {
  id: string;
  email: string;
  role: string;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export class TokenService {
  private accessSecret: string;
  private refreshSecret: string;
  private accessExpiry: string;
  private refreshExpiry: string;

  constructor() {
    this.accessSecret = process.env.JWT_ACCESS_SECRET || 'default-access-secret';
    this.refreshSecret = process.env.JWT_REFRESH_SECRET || 'default-refresh-secret';
    this.accessExpiry = process.env.JWT_ACCESS_EXPIRY || '15m';
    this.refreshExpiry = process.env.JWT_REFRESH_EXPIRY || '7d';

    if (!process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET) {
      logger.warn('JWT secrets not properly configured. Using default values.');
    }
  }

  /**
   * Generate access and refresh tokens
   */
  generateTokenPair(payload: TokenPayload): TokenPair {
    const accessToken = jwt.sign(
      payload, 
      this.accessSecret, 
      {
        expiresIn: this.accessExpiry,
        issuer: 'express-server',
        audience: 'express-client'
      }
    );

    const refreshToken = jwt.sign(
      { id: payload.id }, // Minimal payload for refresh token
      this.refreshSecret,
      {
        expiresIn: this.refreshExpiry,
        issuer: 'express-server',
        audience: 'express-client'
      }
    );

    logger.info(`Generated token pair for user: ${payload.id}`);

    return { accessToken, refreshToken };
  }

  /**
   * Verify access token
   */
  verifyAccessToken(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, this.accessSecret, {
        issuer: 'express-server',
        audience: 'express-client'
      }) as TokenPayload;

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new AppError('Access token expired', 401);
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new AppError('Invalid access token', 401);
      }
      throw new AppError('Token verification failed', 401);
    }
  }

  /**
   * Verify refresh token
   */
  verifyRefreshToken(token: string): { id: string } {
    try {
      const decoded = jwt.verify(token, this.refreshSecret, {
        issuer: 'express-server',
        audience: 'express-client'
      }) as { id: string };

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new AppError('Refresh token expired', 401);
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new AppError('Invalid refresh token', 401);
      }
      throw new AppError('Token verification failed', 401);
    }
  }

  /**
   * Generate only access token (used for refresh)
   */
  generateAccessToken(payload: TokenPayload): string {
    return jwt.sign(
      payload, 
      this.accessSecret, 
      {
        expiresIn: this.accessExpiry,
        issuer: 'express-server',
        audience: 'express-client'
      }
    );
  }

  /**
   * Decode token without verification (for debugging)
   */
  decodeToken(token: string): any {
    return jwt.decode(token);
  }
}