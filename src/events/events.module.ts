import { Module } from '@nestjs/common';
import { TimingInterceptor } from '../common/timing.interceptor';
import { EventAuthorizationGuard } from './event-authorization.guard';
import { EventPolicy } from './event.policy';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  controllers: [EventsController],
  providers: [EventsService, EventPolicy, EventAuthorizationGuard, TimingInterceptor],
})
export class EventsModule {}
