import type { Role } from './roles.enum';

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
  type: 'access' | 'refresh';
  jti?: string;
  familyId?: string;
}
