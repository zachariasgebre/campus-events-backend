import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { Request } from 'express';

@Injectable()
export class TimingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(TimingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const url = request.originalUrl;
    const startedAt = Date.now();
    this.logger.log(`Request started: ${url}`);

    return next.handle().pipe(
      tap({
        complete: () => this.logger.log(`Request completed in ${Date.now() - startedAt}ms: ${url}`),
        error: () => this.logger.warn(`Request failed after ${Date.now() - startedAt}ms: ${url}`),
      }),
    );
  }
}
