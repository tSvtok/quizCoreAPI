import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Role } from '../common/enums/role.enum';
import { User, UserDocument } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private userModel: Model<User>) {}

  async create(data: {
    nom: string;
    email: string;
    passwordHash: string;
    role: Role;
  }): Promise<UserDocument> {
    try {
      return await this.userModel.create(data);
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException('Email already in use');
      }
      throw error;
    }
  }

  findByEmailWithPassword(email: string) {
    return this.userModel
      .findOne({ email: email.toLowerCase() })
      .select('+passwordHash')
      .exec();
  }
  findByEmail(email: string) {
    return this.userModel.findOne({ email: email.toLowerCase() }).exec();
  }
  findById(id: string) {
    return this.userModel.findById(id).exec();
  }
}
