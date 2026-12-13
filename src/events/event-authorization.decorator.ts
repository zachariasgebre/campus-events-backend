import { SetMetadata } from '@nestjs/common';

export type EventAuthorizationAction = 'create' | 'delete';
export const EVENT_AUTHORIZATION_ACTION = 'eventAuthorizationAction';

export const AuthorizeEventAction = (action: EventAuthorizationAction) =>
  SetMetadata(EVENT_AUTHORIZATION_ACTION, action);
