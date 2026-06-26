import { SetMetadata } from '@nestjs/common';

import { AdminRole } from '../entities/admin.entity';

export const ROLES_KEY = 'roles';

/**
 * Restrict a route to one or more admin roles, e.g. `@Roles(AdminRole.OWNER)`.
 * Must be combined with `JwtAuthGuard` and `RolesGuard`.
 */
export const Roles = (...roles: AdminRole[]) => SetMetadata(ROLES_KEY, roles);
