import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '../users/user.model';
import { Event } from './event.model';

export interface AuthenticatedUser {
  id: number;
  email: string;
  roles: UserRole[];
}

@Injectable()
export class EventPolicy {
  assertCanCreate(user: AuthenticatedUser): void {
    if (this.isAdmin(user) || this.isOrganizer(user)) return;
    throw new ForbiddenException('Only administrators and organizers can create events');
  }

  assertCanView(user: AuthenticatedUser, event: Event): void {
    if (this.isAdmin(user) || this.isOrganizer(user)) return;
    if (user.roles.includes(UserRole.STUDENT) && event.isPublished) return;
    throw new NotFoundException('Event not found');
  }

  assertCanManage(user: AuthenticatedUser, event: Event): void {
    if (this.isAdmin(user)) return;
    if (this.isOrganizer(user)) {
      if (event.organizerId === user.id) return;
      throw new NotFoundException('Event not found');
    }
    throw new ForbiddenException('Students cannot modify events or sessions');
  }

  private isAdmin(user: AuthenticatedUser): boolean {
    return user.roles.includes(UserRole.ADMIN);
  }

  private isOrganizer(user: AuthenticatedUser): boolean {
    return user.roles.includes(UserRole.ORGANIZER);
  }
}
