import { Request, Response } from 'express';
import { UserService } from '../services/user.service';
import { ApiResponse } from '../models';
import logger from '../utils/logger';

export class UserController {
  private userService: UserService;

  constructor() {
    this.userService = new UserService();
  }

  register = async (req: Request, res: Response): Promise<void> => {
    const { email, password, username } = req.body;

    const user = await this.userService.createUser({
      email,
      password,
      username
    });

    const response: ApiResponse = {
      success: true,
      data: {
        id: user.id,
        email: user.email,
        username: user.username
      }
    };

    res.status(201).json(response);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body;

    const { user, token } = await this.userService.authenticateUser(
      email,
      password
    );

    const response: ApiResponse = {
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role
        },
        token
      }
    };

    res.status(200).json(response);
  };

  getProfile = async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const user = await this.userService.getUserById(userId);

    const response: ApiResponse = {
      success: true,
      data: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role
      }
    };

    res.status(200).json(response);
  };

  updateProfile = async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const updates = req.body;

    const user = await this.userService.updateUser(userId, updates);

    const response: ApiResponse = {
      success: true,
      data: user
    };

    res.status(200).json(response);
  };

  getAllUsers = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;

    const { users, total } = await this.userService.getAllUsers(page, limit);

    const response: ApiResponse = {
      success: true,
      data: users,
      meta: {
        page,
        limit,
        total
      }
    };

    res.status(200).json(response);
  };

  getUserById = async (req: Request, res: Response): Promise<void> => {
    const { id } = req.params;
    const user = await this.userService.getUserById(id);

    const response: ApiResponse = {
      success: true,
      data: user
    };

    res.status(200).json(response);
  };
}