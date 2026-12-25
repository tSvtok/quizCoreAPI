import { Role } from '../enums/role.enum';

export interface AuthUser {
  id: string;
  nom: string;
  email: string;
  role: Role;
}