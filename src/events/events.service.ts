import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '../users/user.model';
import { CreateEventDto } from './dto/create-event.dto';
import { ListEventsQueryDto } from './dto/list-events-query.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { UpdateSessionDto } from './dto/update-session.dto';
import { AuthenticatedUser, EventPolicy } from './event.policy';
import { Event, PaginatedEvents, Session } from './event.model';
import { MailService } from '../mail/mail.service';
import { UsersService } from '../users/users.service';
import { promises as fs } from 'fs';
import { join } from 'path';
import { randomBytes } from 'crypto';
import { EventsGateway } from './events.gateway';
import type sharpType from 'sharp';

const sharp = require('sharp') as typeof sharpType;

const dateFromToday = (offsetDays: number, hour = 17) => {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

@Injectable()
export class EventsService {
  private readonly events: Event[] = [
    { id: 101, title: 'Robotics Showcase', description: 'Campus robotics projects and demonstrations.', location: 'Engineering Hall', eventDate: dateFromToday(8), category: 'Showcase', isPublished: true, organizerId: 10 },
    { id: 102, title: 'Student Art Exhibition', description: 'Artwork created by campus students.', location: 'Arts Center', eventDate: dateFromToday(12), category: 'Arts', isPublished: true, organizerId: 20 },
    { id: 1, title: 'Welcome Week Meetup', description: 'Meet new students and campus clubs.', location: 'Student Union', eventDate: dateFromToday(-12), category: 'Community', isPublished: true, organizerId: 10 },
    { id: 2, title: 'Intro to Robotics', description: 'Build and program a small robot with the engineering club.', location: 'Engineering Lab 2', eventDate: dateFromToday(3), category: 'Workshop', isPublished: true, organizerId: 10 },
    { id: 3, title: 'Spring Arts Showcase', description: 'Student performances and gallery exhibits.', location: 'Arts Center', eventDate: dateFromToday(15), category: 'Arts', isPublished: true, organizerId: 20 },
    { id: 4, title: 'Career Paths in Climate Tech', description: 'A panel with alumni working in climate technology.', location: 'Science Hall 110', eventDate: dateFromToday(9), category: 'Talk', isPublished: true, organizerId: 20 },
    { id: 5, title: 'Open Mic Night', description: 'An evening of student music, poetry, and comedy.', location: 'The Commons', eventDate: dateFromToday(22), category: 'Arts', isPublished: false, organizerId: 20 },
    { id: 6, title: 'Data Visualization Lab', description: 'A hands-on introduction to visual storytelling with data.', location: 'Library Learning Studio', eventDate: dateFromToday(6), category: 'Workshop', isPublished: true, organizerId: 10 },
    { id: 7, title: 'Volunteer Park Cleanup', description: 'Join the campus service group for a neighborhood cleanup.', location: 'North Gate', eventDate: dateFromToday(-2), category: 'Community', isPublished: true, organizerId: 10 },
    { id: 8, title: 'Student Research Lightning Talks', description: 'Short presentations of current undergraduate research.', location: 'Research Commons', eventDate: dateFromToday(30), category: 'Talk', isPublished: false, organizerId: 20 },
    { id: 9, title: 'New Student Game Night', description: 'Board games and casual games for all experience levels.', location: 'Residence Hall East', eventDate: dateFromToday(1), category: 'Community', isPublished: true, organizerId: 10 },
    { id: 10, title: 'Portfolio Review Workshop', description: 'Get feedback on a creative portfolio from faculty and peers.', location: 'Design Studio', eventDate: dateFromToday(12), category: 'Workshop', isPublished: true, organizerId: 20 },
  ];

  private readonly sessions: Session[] = [
    { id: 101, eventId: 101, title: 'Autonomous Robotics Demo', speaker: 'Robotics Club', startTime: '10:00', endTime: '10:45' },
    { id: 102, eventId: 102, title: 'Opening Gallery Walk', speaker: 'Student Art Council', startTime: '14:00', endTime: '15:00' },
    { id: 1, eventId: 2, title: 'Robot Basics', speaker: 'Prof. Maya Chen', startTime: '10:00', endTime: '10:45' },
    { id: 2, eventId: 2, title: 'Build and Test', speaker: 'Robotics Club', startTime: '11:00', endTime: '12:00' },
    { id: 3, eventId: 4, title: 'Finding Your First Role', speaker: 'Jordan Lee', startTime: '16:00', endTime: '16:40' },
    { id: 4, eventId: 4, title: 'Alumni Q&A', speaker: 'Climate Tech Alumni Panel', startTime: '16:45', endTime: '17:30' },
    { id: 5, eventId: 3, title: 'Gallery Opening', speaker: 'Student Arts Council', startTime: '18:00', endTime: '19:00' },
  ];
  private nextEventId = 103;

  constructor(
    private readonly policy: EventPolicy,
    private readonly mail: MailService,
    private readonly users: UsersService,
    private readonly gateway: EventsGateway,
  ) {}

  findAll(query: ListEventsQueryDto, user: AuthenticatedUser): PaginatedEvents {
    let results = this.visibleEvents(user);
    if (query.category) {
      results = results.filter((event) => event.category.toLowerCase() === query.category!.toLowerCase());
    }
    if (query.isPublished !== undefined) {
      results = results.filter((event) => event.isPublished === query.isPublished);
    }
    const sortBy = query.sortBy ?? 'eventDate';
    const direction = query.order === 'desc' ? -1 : 1;
    results.sort((a, b) => a[sortBy].localeCompare(b[sortBy]) * direction);

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const total = results.length;
    const start = (page - 1) * limit;
    return { items: results.slice(start, start + limit), total, page, limit };
  }

  findUpcoming(user: AuthenticatedUser): Event[] {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return this.visibleEvents(user)
      .filter((event) => new Date(event.eventDate) >= today)
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  }

  findOne(id: number, user: AuthenticatedUser): Event {
    const event = this.getEventOrThrow(id);
    this.policy.assertCanView(user, event);
    return event;
  }

  findSessions(id: number, user: AuthenticatedUser): Session[] {
    this.findOne(id, user);
    return this.sessions.filter((session) => session.eventId === id);
  }

  create(dto: CreateEventDto, user: AuthenticatedUser): Event {
    this.policy.assertCanCreate(user);
    const event: Event = { id: this.nextEventId++, ...dto, organizerId: user.id };
    this.events.push(event);
    this.gateway.publishChange('created', event);
    return event;
  }

  async update(user: AuthenticatedUser, id: number, dto: UpdateEventDto): Promise<Event> {
    const event = this.events.find((item) => item.id === id);
    if (!event) throw new NotFoundException('Event not found');
    if (!this.policy.canManage(user, event)) {
      if (this.policy.isOrganizer(user)) {
        throw new NotFoundException('Event not found');
      }
      throw new ForbiddenException('Students cannot modify events or sessions');
    }
    const { title, description, location, eventDate, category, isPublished } = dto;
    Object.assign(event, Object.fromEntries(Object.entries({ title, description, location, eventDate, category, isPublished }).filter(([, value]) => value !== undefined)));
    this.gateway.publishChange('updated', event);
    if (user.id !== event.organizerId) {
      const email = this.users.findEmailById(event.organizerId);
      if (email && this.mail.isConfigured()) {
        try {
          await this.mail.sendEventUpdated(email, event.title);
        } catch (error) {
          this.mail.logFailure(error);
        }
      }
    }
    return event;
  }

  async updateEvent(id: number, dto: UpdateEventDto, user: AuthenticatedUser): Promise<Event> {
    return this.update(user, id, dto);
  }

  async savePoster(user: AuthenticatedUser, eventId: number, file: Express.Multer.File) {
    const event = this.events.find((item) => item.id === eventId);
    if (!event) throw new NotFoundException('Event not found');
    if (!this.policy.canManage(user, event)) {
      if (this.policy.isOrganizer(user)) throw new NotFoundException('Event not found');
      throw new ForbiddenException('Students cannot modify events or sessions');
    }
    const metadata = await sharp(file.buffer, { limitInputPixels: 40_000_000 }).metadata().catch(() => undefined);
    const isJpeg = metadata?.format === 'jpeg' && file.mimetype === 'image/jpeg';
    const isPng = metadata?.format === 'png' && file.mimetype === 'image/png';
    if (!isJpeg && !isPng) throw new BadRequestException('File content must be a valid JPEG or PNG image');
    const extension = isJpeg ? '.jpg' : '.png';
    const filename = `${Date.now()}-${randomBytes(8).toString('hex')}${extension}`;
    const uploadDirectory = join(process.cwd(), 'uploads');
    await fs.mkdir(uploadDirectory, { recursive: true });
    const processedImage = await sharp(file.buffer, { limitInputPixels: 40_000_000 })
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .toFormat(isJpeg ? 'jpeg' : 'png')
      .toBuffer();
    await fs.writeFile(join(uploadDirectory, filename), processedImage, { flag: 'wx' });
    const oldPoster = event.posterFile;
    event.posterFile = filename;
    if (oldPoster) await fs.unlink(join(uploadDirectory, oldPoster)).catch(() => undefined);
    return { eventId: event.id, posterFile: filename };
  }

  async getPoster(user: AuthenticatedUser, eventId: number) {
    const event = this.getEventOrThrow(eventId);
    this.policy.assertCanView(user, event);
    if (!event.posterFile) throw new NotFoundException('Poster not found');
    return { path: join(process.cwd(), 'uploads', event.posterFile), filename: event.posterFile };
  }

  async deleteEvent(id: number, user: AuthenticatedUser): Promise<Event> {
    const event = this.getEventOrThrow(id);
    this.policy.assertCanManage(user, event);
    this.events.splice(this.events.indexOf(event), 1);
    this.gateway.publishChange('deleted', event);
    if (event.posterFile) await fs.unlink(join(process.cwd(), 'uploads', event.posterFile)).catch(() => undefined);
    for (let index = this.sessions.length - 1; index >= 0; index--) {
      if (this.sessions[index].eventId === id) this.sessions.splice(index, 1);
    }
    return event;
  }

  updateSession(eventId: number, sessionId: number, dto: UpdateSessionDto, user: AuthenticatedUser): Session {
    const event = this.events.find((item) => item.id === eventId);
    if (!event) throw new NotFoundException('Event not found');
    const session = this.sessions.find((item) => item.id === sessionId);
    if (!session || session.eventId !== event.id) throw new NotFoundException('Session not found');
    if (!this.policy.canManage(user, event)) {
      if (this.policy.isOrganizer(user)) {
        throw new NotFoundException('Event not found');
      }
      throw new ForbiddenException('Students cannot modify events or sessions');
    }
    const { title, speaker, startTime, endTime } = dto;
    Object.assign(session, Object.fromEntries(Object.entries({ title, speaker, startTime, endTime }).filter(([, value]) => value !== undefined)));
    return session;
  }

  assertCanCreate(user: AuthenticatedUser): void {
    this.policy.assertCanCreate(user);
  }

  assertCanManageEvent(eventId: number, user: AuthenticatedUser): void {
    this.policy.assertCanManage(user, this.getEventOrThrow(eventId));
  }

  private visibleEvents(user: AuthenticatedUser): Event[] {
    if (user.roles?.includes(UserRole.ADMIN) || user.role === UserRole.ADMIN) return [...this.events];
    if (
      !user.roles?.includes(UserRole.ORGANIZER) &&
      user.role !== UserRole.ORGANIZER &&
      !user.roles?.includes(UserRole.STUDENT) &&
      user.role !== UserRole.STUDENT
    ) {
      throw new ForbiddenException('Unrecognized role');
    }
    return this.events.filter((event) => this.policy.canView(user, event));
  }

  private getEventOrThrow(id: number): Event {
    const event = this.events.find((item) => item.id === id);
    if (!event) throw new NotFoundException(`Event ${id} not found`);
    return event;
  }
}
