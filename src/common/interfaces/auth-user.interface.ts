import { Role } from '../enums/role.enum';

/**
 * Authenticated user attached to the request by JwtStrategy.
 * Used by @CurrentUser() in controllers and by the services.
 */
export interface AuthUser {
  /** User id (MongoDB ObjectId as string). */
  id: string;
  /** Display name. */
  nom: string;
  /** Normalized email. */
  email: string;
  /** Role used for access control. */
  role: Role;
}
