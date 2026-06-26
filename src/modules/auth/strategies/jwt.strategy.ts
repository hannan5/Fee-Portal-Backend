import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { AuthUser, JwtPayload } from '../types/jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      // getOrThrow makes the app fail fast on boot if JWT_SECRET is missing,
      // rather than signing/verifying tokens with an undefined key.
      secretOrKey: configService.getOrThrow<string>('app.jwt.secret'),
    });
  }

  // passport-jwt has already verified the signature and expiry by this point.
  // Whatever we return becomes `request.user`.
  validate(payload: JwtPayload): AuthUser {
    return { id: payload.sub, email: payload.email, role: payload.role };
  }
}
