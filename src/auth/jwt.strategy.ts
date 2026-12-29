import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Role } from '../common/enums/role.enum';
import { UsersService } from '../users/users.service';

/**
 * Passport JWT strategy.
 *
 * Reads the Bearer token, checks its signature and expiry with JWT_SECRET,
 * then reloads the user from the database. The returned object becomes
 * `request.user`, typed as AuthUser.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  /**
   * Validate the token payload and load the current user.
   * @throws UnauthorizedException when the user no longer exists
   */
  async validate(payload: { sub: string; role: Role }) {
    const user = await this.usersService.findById(payload.sub);
    if (!user) throw new UnauthorizedException();
    return { id: user.id, nom: user.nom, email: user.email, role: user.role };
  }
}
