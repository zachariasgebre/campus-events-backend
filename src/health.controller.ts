import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from './auth/public.decorator';

@Controller('health')
export class HealthController {
  @Get()
  @Public()
  @SkipThrottle()
  check() {
    return { status: 'ok' };
  }
}
