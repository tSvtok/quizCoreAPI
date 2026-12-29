import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { UserDocument } from '../users/schemas/user.schema';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

/** Salt rounds used to hash passwords with bcrypt. */
const BCRYPT_ROUNDS = 10;

/**
 * Authentication service.
 *
 * Handles registration (password hashing, unique email), login
 * (password verification, JWT signing) and builds the auth response.
 * Passwords are never stored or returned in clear text.
 */
@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  /**
   * Register a new user. The password is hashed with bcrypt.
   * The email is normalized (lower case, trimmed) by UsersService.
   * @throws ConflictException when the email is already used
   */
  async register(dto: RegisterDto) {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.usersService.create({
      nom: dto.nom,
      email: dto.email,
      passwordHash,
      role: dto.role,
    });
    return this.buildResponse(user);
  }

  /**
   * Log in with email and password.
   * Returns the same response shape as register.
   * @throws UnauthorizedException when the email or the password is wrong
   */
  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmailWithPassword(dto.email);
    const valid = user && (await bcrypt.compare(dto.password, user.passwordHash));
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.buildResponse(user);
  }

  /**
   * Sign a JWT token for the user and return it with the public profile.
   * The token payload holds the user id (sub) and the role.
   */
  private async buildResponse(user: UserDocument) {
    const payload = { sub: user.id, role: user.role };
    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: { id: user.id, nom: user.nom, email: user.email, role: user.role },
    };
  }
}
