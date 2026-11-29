export enum UserRole {
  ADMIN = 'ADMIN',
  ORGANIZER = 'ORGANIZER',
  STUDENT = 'STUDENT',
}

export interface User {
  id: number;
  email: string;
  passwordHash: string;
  refreshHash: string | null;
  roles: UserRole[];
}

export type PublicUser = Pick<User, 'id' | 'email' | 'roles'>;
