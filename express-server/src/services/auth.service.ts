import bcrypt from 'bcryptjs';
import { User } from '../models';
import { TokenService } from './token.service';
import { AppError } from '../middleware/errorHandler';
import logger from '../utils/logger';

interface RegisterDto {
  email: string;
  password: string;
  username: string;
}

interface AuthResult {
  user: User;
  tokens: {
    accessToken: string;
    refreshToken: string;
  };
}

export class AuthService {
  private tokenService: TokenService;
  // In a real application, these would be database operations
  private users: Map<string, User> = new Map();
  private refreshTokens: Map<string, string> = new Map(); // token -> userId
  private nextId = 1;

  constructor() {
    this.tokenService = new TokenService();
    this.seedDemoUsers();
  }

  /**
   * Register a new user
   */
  async register(data: RegisterDto): Promise<AuthResult> {
    // Check if user already exists
    const existingUser = Array.from(this.users.values()).find(
      u => u.email === data.email
    );

    if (existingUser) {
      throw new AppError('User with this email already exists', 409);
    }

    // Hash password
    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS || '10');
    const passwordHash = await bcrypt.hash(data.password, saltRounds);

    // Create user
    const user: User = {
      id: String(this.nextId++),
      email: data.email,
      username: data.username,
      passwordHash,
      isActive: true,
      role: 'user',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.users.set(user.id, user);
    logger.info(`User registered: ${user.email}`);

    // Generate tokens
    const tokens = this.tokenService.generateTokenPair({
      id: user.id,
      email: user.email,
      role: user.role
    });

    // Store refresh token
    this.refreshTokens.set(tokens.refreshToken, user.id);

    return { user, tokens };
  }

  /**
   * Login user
   */
  async login(email: string, password: string): Promise<AuthResult> {
    const user = Array.from(this.users.values()).find(
      u => u.email === email
    );

    if (!user) {
      throw new AppError('Invalid credentials', 401);
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new AppError('Invalid credentials', 401);
    }

    if (!user.isActive) {
      throw new AppError('Account is deactivated', 403);
    }

    // Generate tokens
    const tokens = this.tokenService.generateTokenPair({
      id: user.id,
      email: user.email,
      role: user.role
    });

    // Store refresh token
    this.refreshTokens.set(tokens.refreshToken, user.id);

    logger.info(`User logged in: ${user.email}`);

    return { user, tokens };
  }

  /**
   * Refresh access token
   */
  async refreshAccessToken(refreshToken: string): Promise<{
    accessToken: string;
    user: Pick<User, 'id' | 'email' | 'username' | 'role'>;
  }> {
    // Verify refresh token
    const decoded = this.tokenService.verifyRefreshToken(refreshToken);

    // Check if refresh token exists in storage
    const storedUserId = this.refreshTokens.get(refreshToken);
    if (!storedUserId || storedUserId !== decoded.id) {
      throw new AppError('Invalid refresh token', 401);
    }

    // Get user
    const user = this.users.get(decoded.id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    if (!user.isActive) {
      throw new AppError('Account is deactivated', 403);
    }

    // Generate new access token
    const accessToken = this.tokenService.generateAccessToken({
      id: user.id,
      email: user.email,
      role: user.role
    });

    logger.info(`Access token refreshed for user: ${user.email}`);

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role
      }
    };
  }

  /**
   * Logout user
   */
  async logout(refreshToken: string): Promise<void> {
    // Remove refresh token from storage
    this.refreshTokens.delete(refreshToken);
    logger.info('User logged out, refresh token removed');
  }

  /**
   * Get user by ID
   */
  async getUserById(id: string): Promise<User> {
    const user = this.users.get(id);
    if (!user) {
      throw new AppError('User not found', 404);
    }
    return user;
  }

  /**
   * Seed demo users
   */
  private async seedDemoUsers(): Promise<void> {
    // Create admin user
    const adminPassword = await bcrypt.hash('admin123', 10);
    const adminUser: User = {
      id: String(this.nextId++),
      email: 'admin@example.com',
      username: 'admin',
      passwordHash: adminPassword,
      isActive: true,
      role: 'admin',
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.users.set(adminUser.id, adminUser);

    // Create test user
    const userPassword = await bcrypt.hash('user123', 10);
    const testUser: User = {
      id: String(this.nextId++),
      email: 'user@example.com',
      username: 'testuser',
      passwordHash: userPassword,
      isActive: true,
      role: 'user',
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.users.set(testUser.id, testUser);

    logger.info('Demo users seeded');
  }
}