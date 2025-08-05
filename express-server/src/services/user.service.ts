import { User } from '../models';
import { AppError } from '../middleware/errorHandler';
import logger from '../utils/logger';

interface CreateUserDto {
  email: string;
  password: string;
  username: string;
}

interface UpdateUserDto {
  username?: string;
  email?: string;
}

export class UserService {
  // In a real application, these would interact with a database
  private users: Map<string, User> = new Map();
  private nextId = 1;

  async createUser(data: CreateUserDto): Promise<User> {
    // Check if user already exists
    const existingUser = Array.from(this.users.values()).find(
      u => u.email === data.email
    );

    if (existingUser) {
      throw new AppError('User with this email already exists', 409);
    }

    // In real app, hash the password
    const user: User = {
      id: String(this.nextId++),
      email: data.email,
      username: data.username,
      passwordHash: data.password, // Should be hashed
      isActive: true,
      role: 'user',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.users.set(user.id, user);
    logger.info(`User created: ${user.id}`);

    return user;
  }

  async authenticateUser(
    email: string,
    password: string
  ): Promise<{ user: User; token: string }> {
    const user = Array.from(this.users.values()).find(
      u => u.email === email
    );

    if (!user || user.passwordHash !== password) {
      throw new AppError('Invalid credentials', 401);
    }

    // In real app, generate JWT token
    const token = `mock-jwt-token-for-${user.id}`;

    return { user, token };
  }

  async getUserById(id: string): Promise<User> {
    const user = this.users.get(id);

    if (!user) {
      throw new AppError('User not found', 404);
    }

    return user;
  }

  async updateUser(id: string, updates: UpdateUserDto): Promise<User> {
    const user = await this.getUserById(id);

    if (updates.email) {
      // Check if email is taken
      const emailExists = Array.from(this.users.values()).some(
        u => u.id !== id && u.email === updates.email
      );

      if (emailExists) {
        throw new AppError('Email already in use', 409);
      }

      user.email = updates.email;
    }

    if (updates.username) {
      user.username = updates.username;
    }

    user.updatedAt = new Date();
    logger.info(`User updated: ${user.id}`);

    return user;
  }

  async getAllUsers(
    page: number,
    limit: number
  ): Promise<{ users: User[]; total: number }> {
    const allUsers = Array.from(this.users.values());
    const start = (page - 1) * limit;
    const end = start + limit;

    const users = allUsers.slice(start, end);

    return {
      users,
      total: allUsers.length
    };
  }

  // Add demo users
  async seedDemoUsers(): Promise<void> {
    await this.createUser({
      email: 'admin@example.com',
      password: 'admin123',
      username: 'admin'
    });

    const adminUser = Array.from(this.users.values()).find(
      u => u.email === 'admin@example.com'
    );
    if (adminUser) {
      adminUser.role = 'admin';
    }

    await this.createUser({
      email: 'user@example.com',
      password: 'user123',
      username: 'testuser'
    });

    logger.info('Demo users seeded');
  }
}