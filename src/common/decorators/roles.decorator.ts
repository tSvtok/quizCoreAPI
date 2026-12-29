import { SetMetadata } from '@nestjs/common';
import { Role } from '../enums/role.enum';

/** Metadata key read by RolesGuard. */
export const ROLES_KEY = 'roles';

/**
 * Attach the allowed roles to a route or a controller.
 * Example: @Roles(Role.FORMATEUR) allows only formateurs.
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
