import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { Event } from './event.model';

@WebSocketGateway({ namespace: '/events', cors: { origin: process.env.FRONTEND_ORIGIN || 'http://localhost:3000' } })
export class EventsGateway {
  @WebSocketServer()
  private server?: Server;

  publishChange(action: 'created' | 'updated' | 'deleted', event: Event): void {
    if (!event.isPublished) return;
    this.server?.emit('event.changed', {
      action,
      event: {
        id: event.id,
        title: event.title,
        eventDate: event.eventDate,
        category: event.category,
        isPublished: event.isPublished,
      },
    });
  }
}
