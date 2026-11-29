import { SetMetadata } from '@nestjs/common';

export type EventAuthorizationAction = 'create' | 'update' | 'delete' | 'session:update';
export const EVENT_AUTHORIZATION_ACTION = 'eventAuthorizationAction';

export const AuthorizeEventAction = (action: EventAuthorizationAction) =>
  SetMetadata(EVENT_AUTHORIZATION_ACTION, action);
