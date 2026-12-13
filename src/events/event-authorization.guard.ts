import { BadRequestException, CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedUser } from './event.policy';
import { EventAuthorizationAction, EVENT_AUTHORIZATION_ACTION } from './event-authorization.decorator';
import { EventsService } from './events.service';

interface AuthorizedRequest {
  user: AuthenticatedUser;
  params: { id?: string; sessionId?: string };
}

@Injectable()
export class EventAuthorizationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly events: EventsService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const action = this.reflector.get<EventAuthorizationAction>(
      EVENT_AUTHORIZATION_ACTION,
      context.getHandler(),
    );
    const request = context.switchToHttp().getRequest<AuthorizedRequest>();
    const user = request.user;
    if (!user) return false;

    if (action === 'create') {
      this.events.assertCanCreate(user);
      return true;
    }

    const eventId = this.parseId(request.params.id, 'event id');
    if (action === 'delete') {
      this.events.assertCanManageEvent(eventId, user);
    }
    return true;
  }

  private parseId(value: string | undefined, name: string): number {
    const id = Number(value);
    if (!value || !Number.isInteger(id) || id < 1) {
      throw new BadRequestException(`Invalid ${name}`);
    }
    return id;
  }
}
