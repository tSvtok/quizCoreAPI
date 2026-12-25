import { randomBytes } from 'crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Role } from '../common/enums/role.enum';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';
import { Classe, ClasseDocument } from './schemas/class.schema';

@Injectable()
export class ClassesService {
  constructor(@InjectModel(Classe.name) private classModel: Model<Classe>) {}

  async create(user: AuthUser, dto: CreateClassDto): Promise<ClasseDocument> {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        return await this.classModel.create({
          ...dto,
          formateur: new Types.ObjectId(user.id),
          code: this.generateCode(),
        });
      } catch (error: any) {
        if (error?.code === 11000) continue; // code already used, try again
        throw error;
      }
    }
    throw new ConflictException('Could not generate a unique class code');
  }

  findAllFor(user: AuthUser) {
    const filter =
      user.role === Role.FORMATEUR
        ? { formateur: user.id }
        : { apprenants: user.id };
    return this.classModel.find(filter).sort({ createdAt: -1 }).exec();
  }

  async findOneFor(id: string, user: AuthUser): Promise<ClasseDocument> {
    const classe = await this.findOrFail(id);
    if (!this.isOwner(classe, user.id) && !this.isMember(classe, user.id)) {
      throw new ForbiddenException('You do not have access to this class');
    }
    return classe;
  }

  async update(
    id: string,
    user: AuthUser,
    dto: UpdateClassDto,
  ): Promise<ClasseDocument> {
    const classe = await this.findOrFail(id);
    if (!this.isOwner(classe, user.id)) {
      throw new ForbiddenException('Only the class owner can edit it');
    }
    Object.assign(classe, dto);
    return classe.save();
  }

  async addMember(classId: string, userId: string): Promise<void> {
    await this.classModel
      .updateOne(
        { _id: classId },
        { $addToSet: { apprenants: new Types.ObjectId(userId) } },
      )
      .exec();
  }

  async findMembers(id: string, user: AuthUser) {
    await this.findOwnedOrFail(id, user);
    const classe = await this.classModel
      .findById(id)
      .populate('apprenants', 'nom email')
      .exec();
    return classe?.apprenants ?? [];
  }

  

  // Reusable by Invitations and Quizzes later
  async findOwnedOrFail(id: string, user: AuthUser): Promise<ClasseDocument> {
    const classe = await this.findOrFail(id);
    if (!this.isOwner(classe, user.id)) {
      throw new ForbiddenException('Only the class owner can do this');
    }
    return classe;
  }

  private async findOrFail(id: string): Promise<ClasseDocument> {
    const classe = await this.classModel.findById(id).exec();
    if (!classe) throw new NotFoundException('Class not found');
    return classe;
  }

  private isOwner(classe: ClasseDocument, userId: string): boolean {
    return classe.formateur.toString() === userId;
  }

  private isMember(classe: ClasseDocument, userId: string): boolean {
    return classe.apprenants.some((a) => a.toString() === userId);
  }

  private generateCode(): string {
    return randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  }
}