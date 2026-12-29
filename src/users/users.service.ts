import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Role } from '../common/enums/role.enum';
import { User, UserDocument } from './schemas/user.schema';

/**
 * Data access service for user accounts.
 * Emails are always normalized to lower case before any query or write.
 */
@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<User>) {}

  /**
   * Create a user account.
   * @throws ConflictException when the email is already in use (unique index)
   */
  async create(data: {
    nom: string;
    email: string;
    passwordHash: string;
    role: Role;
  }): Promise<UserDocument> {
    try {
      return await this.userModel.create({
        ...data,
        email: data.email.toLowerCase().trim(),
      });
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException('Email already in use');
      }
      throw error;
    }
  }

  /**
   * Find a user by email and include the password hash (hidden by default).
   * Used only by AuthService for login.
   */
  findByEmailWithPassword(email: string) {
    return this.userModel
      .findOne({ email: email.toLowerCase().trim() })
      .select('+passwordHash')
      .exec();
  }

  /** Find a user by email (without password hash). */
  findByEmail(email: string) {
    return this.userModel
      .findOne({ email: email.toLowerCase().trim() })
      .exec();
  }

  /** Find a user by id (without password hash). */
  findById(id: string) {
    return this.userModel.findById(id).exec();
  }
}
