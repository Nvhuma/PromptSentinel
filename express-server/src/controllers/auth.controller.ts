import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { CompanyService } from '../services/company.service';
import { ApiResponse, RegisterCompanyDto } from '../models';
import { AppError } from '../middleware/errorHandler';
import logger from '../utils/logger';

export class AuthController {
  private authService: AuthService;
  private companyService: CompanyService;

  constructor() {
    this.authService = new AuthService();
    this.companyService = new CompanyService();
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

  /**
   * Register a new company
   */
  registerCompany = async (req: Request, res: Response): Promise<void> => {
    const data: RegisterCompanyDto = req.body;

    const result = await this.companyService.registerCompany(data);

    const response: ApiResponse = {
      success: true,
      data: {
        organization: {
          id: result.organization.id,
          name: result.organization.name,
          domain: result.organization.domain,
          status: result.organization.status
        },
        admin: {
          id: result.admin.id,
          email: result.admin.email,
          firstName: result.admin.firstName,
          lastName: result.admin.lastName,
          role: result.admin.role
        },
        verificationToken: result.verificationToken,
        nextSteps: result.nextSteps
      }
    };

    res.status(201).json(response);
    logger.info(`Company registered: ${result.organization.name}`);
  };

  /**
   * Verify domain ownership
   */
  verifyDomain = async (req: Request, res: Response): Promise<void> => {
    const { token } = req.body;

    if (!token) {
      throw new AppError('Verification token required', 400);
    }

    const organization = await this.companyService.verifyDomain(token);

    const response: ApiResponse = {
      success: true,
      data: {
        organization: {
          id: organization.id,
          name: organization.name,
          domain: organization.domain,
          status: organization.status,
          verified: organization.verified
        },
        message: 'Domain verified successfully'
      }
    };

    res.status(200).json(response);
  };
}