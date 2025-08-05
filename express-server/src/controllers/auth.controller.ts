import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { ApiResponse } from '../models';
import { AppError } from '../middleware/errorHandler';
import logger from '../utils/logger';

export class AuthController {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  /**
   * Register a new user
   */
  register = async (req: Request, res: Response): Promise<void> => {
    const { email, password, username } = req.body;

    const result = await this.authService.register({
      email,
      password,
      username
    });

    const response: ApiResponse = {
      success: true,
      data: {
        user: {
          id: result.user.id,
          email: result.user.email,
          username: result.user.username,
          role: result.user.role
        },
        tokens: result.tokens
      }
    };

    res.status(201).json(response);
    logger.info(`User registered: ${result.user.email}`);
  };

  /**
   * Login user
   */
  login = async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body;

    const result = await this.authService.login(email, password);

    const response: ApiResponse = {
      success: true,
      data: {
        user: {
          id: result.user.id,
          email: result.user.email,
          username: result.user.username,
          role: result.user.role
        },
        tokens: result.tokens
      }
    };

    res.status(200).json(response);
    logger.info(`User logged in: ${result.user.email}`);
  };

  /**
   * Refresh access token
   */
  refreshToken = async (req: Request, res: Response): Promise<void> => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw new AppError('Refresh token required', 400);
    }

    const result = await this.authService.refreshAccessToken(refreshToken);

    const response: ApiResponse = {
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user
      }
    };

    res.status(200).json(response);
  };

  /**
   * Logout user (optional - can be handled client-side)
   */
  logout = async (req: Request, res: Response): Promise<void> => {
    // In a real application, you might want to:
    // 1. Blacklist the token
    // 2. Remove refresh token from database
    // 3. Clear any server-side sessions

    const userId = req.user?.id;
    if (userId) {
      logger.info(`User logged out: ${userId}`);
    }

    const response: ApiResponse = {
      success: true,
      data: {
        message: 'Logged out successfully'
      }
    };

    res.status(200).json(response);
  };

  /**
   * Get current user info
   */
  getCurrentUser = async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const user = await this.authService.getUserById(userId);

    const response: ApiResponse = {
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role
        }
      }
    };

    res.status(200).json(response);
  };
}