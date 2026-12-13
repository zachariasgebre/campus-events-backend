import { Module } from '@nestjs/common';
import { TimingInterceptor } from '../common/timing.interceptor';
import { EventAuthorizationGuard } from './event-authorization.guard';
import { EventPolicy } from './event.policy';
import { RolesGuard } from '../auth/roles.guard';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { MailModule } from '../mail/mail.module';
import { UsersModule } from '../users/users.module';
import { EventsGateway } from './events.gateway';

@Module({
  controllers: [EventsController],
  imports: [MailModule, UsersModule],
  providers: [EventsService, EventPolicy, EventAuthorizationGuard, RolesGuard, TimingInterceptor, EventsGateway],
})
export class EventsModule {}
