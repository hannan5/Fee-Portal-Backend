import { AdminRole } from '../entities/admin.entity';

/** Claims encoded into the signed JWT. `sub` is the admin's primary key. */
export interface JwtPayload {
  sub: number;
  email: string;
  role: AdminRole;
}

/** Shape attached to `request.user` after the JWT strategy validates a token. */
export interface AuthUser {
  id: number;
  email: string;
  role: AdminRole;
}
