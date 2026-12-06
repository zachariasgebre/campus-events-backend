import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserRole } from '../users/user.model';

export interface AccessTokenPayload {
  sub: number;
  email: string;
  roles: UserRole[];
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      algorithms: ['HS256'],
    });
  }

  validate(payload: AccessTokenPayload) {
    const validRoles = Object.values(UserRole) as string[];
    if (
      !Number.isInteger(payload.sub) ||
      !payload.email ||
      !Array.isArray(payload.roles) ||
      !payload.roles.every((role) => validRoles.includes(role))
    ) {
      throw new UnauthorizedException();
    }
    return { id: payload.sub, email: payload.email, role: payload.roles[0], roles: payload.roles };
  }
}
