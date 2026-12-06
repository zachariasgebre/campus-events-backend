import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '../users/user.model';
import { Event } from './event.model';

export interface AuthenticatedUser {
  id: number;
  email: string;
  role?: UserRole;
  roles?: UserRole[];
}

@Injectable()
export class EventPolicy {
  canManage(user: AuthenticatedUser, event: Event): boolean {
    return this.hasRole(user, UserRole.ADMIN) || (this.hasRole(user, UserRole.ORGANIZER) && event.organizerId === user.id);
  }

  canView(user: AuthenticatedUser, event: Event): boolean {
    return event.isPublished || this.hasRole(user, UserRole.ADMIN) || (this.hasRole(user, UserRole.ORGANIZER) && event.organizerId === user.id);
  }

  assertCanCreate(user: AuthenticatedUser): void {
    if (this.hasRole(user, UserRole.ADMIN) || this.hasRole(user, UserRole.ORGANIZER)) return;
    throw new ForbiddenException('Only administrators and organizers can create events');
  }

  assertCanView(user: AuthenticatedUser, event: Event): void {
    if (this.canView(user, event)) return;
    throw new NotFoundException('Event not found');
  }

  assertCanManage(user: AuthenticatedUser, event: Event): void {
    if (this.canManage(user, event)) return;
    if (this.hasRole(user, UserRole.ORGANIZER)) throw new NotFoundException('Event not found');
    throw new ForbiddenException('Students cannot modify events or sessions');
  }

  isOrganizer(user: AuthenticatedUser): boolean {
    return this.hasRole(user, UserRole.ORGANIZER);
  }

  private hasRole(user: AuthenticatedUser, role: UserRole): boolean {
    return user.role === role || user.roles?.includes(role) === true;
  }
}
