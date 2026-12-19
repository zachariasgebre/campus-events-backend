import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { UserRole } from '../src/users/user.model';
import type sharpType from 'sharp';
import { ApiExceptionFilter } from '../src/common/api-exception.filter';

const sharp = require('sharp') as typeof sharpType;

describe('Campus Fair authorization (e2e)', () => {
  let app: INestApplication;
  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'authorization-e2e-access-secret-long-and-unique';
    process.env.JWT_REFRESH_SECRET = 'authorization-e2e-refresh-secret-different';
    const { AppModule } = await import('../src/app.module');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new ApiExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    delete process.env.JWT_ACCESS_SECRET;
    delete process.env.JWT_REFRESH_SECRET;
  });

  async function token(id: number, role: UserRole): Promise<string> {
    return app.get(JwtService).signAsync(
      { sub: id, email: `user-${id}@example.edu`, roles: [role] },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: '15m', algorithm: 'HS256' },
    );
  }

  async function bearer(id: number, role: UserRole) {
    return `Bearer ${await token(id, role)}`;
  }

  it('allows ADMIN to update an event owned by another organizer', async () => {
    const response = await api().patch('/api/events/3').set('Authorization', await bearer(1, UserRole.ADMIN))
      .send({ description: 'Updated by admin' }).expect(200);
    expect(response.body.description).toBe('Updated by admin');
    expect(response.body.organizerId).toBe(20);
  });

  it('covers event and session update cases 1 through 9 from the authorization plan', async () => {
    const admin = await bearer(1, UserRole.ADMIN);
    const owner = await bearer(10, UserRole.ORGANIZER);
    const otherOrganizer = await bearer(20, UserRole.ORGANIZER);
    const student = await bearer(30, UserRole.STUDENT);

    await api().patch('/api/events/102').set('Authorization', admin).send({ title: 'Admin art update' }).expect(200);
    await api().patch('/api/events/101').set('Authorization', owner).send({ title: 'Owner robotics update' }).expect(200);
    const hiddenEvent = await api().patch('/api/events/102').set('Authorization', owner).send({ title: 'Hidden update' }).expect(404);
    const missingEvent = await api().patch('/api/events/9999').set('Authorization', owner).send({ title: 'Missing update' }).expect(404);
    expect(hiddenEvent.body.message).toBe(missingEvent.body.message);
    await api().patch('/api/events/101').set('Authorization', student).send({ title: 'Student update' }).expect(403);

    await api().patch('/api/events/101/sessions/101').set('Authorization', owner)
      .send({ title: 'Updated robotics demo' }).expect(200);
    await api().patch('/api/events/102/sessions/102').set('Authorization', owner)
      .send({ title: 'Hidden session update' }).expect(404);
    await api().patch('/api/events/101/sessions/101').set('Authorization', student)
      .send({ title: 'Student session update' }).expect(403);
    await api().patch('/api/events/9999').set('Authorization', otherOrganizer)
      .send({ title: 'Missing event' }).expect(404);
    await api().patch('/api/events/101/sessions/102').set('Authorization', admin)
      .send({ title: 'Wrong parent' }).expect(404);
  });

  it('allows an ORGANIZER to update their own event', async () => {
    const response = await api().patch('/api/events/1').set('Authorization', await bearer(10, UserRole.ORGANIZER))
      .send({ title: 'Organizer-owned event updated' }).expect(200);
    expect(response.body.title).toBe('Organizer-owned event updated');
    expect(response.body.organizerId).toBe(10);
  });

  it('conceals another organizer event with 404 and rejects STUDENT updates with 403', async () => {
    await api().patch('/api/events/3').set('Authorization', await bearer(10, UserRole.ORGANIZER))
      .send({ title: 'No access' }).expect(404);
    await api().patch('/api/events/1').set('Authorization', await bearer(30, UserRole.STUDENT))
      .send({ title: 'No access' }).expect(403);
  });

  it('allows an ORGANIZER to update a session under their event', async () => {
    const response = await api().patch('/api/events/2/sessions/1')
      .set('Authorization', await bearer(10, UserRole.ORGANIZER))
      .send({ title: 'Robotics introduction' }).expect(200);
    expect(response.body.title).toBe('Robotics introduction');
    expect(response.body.eventId).toBe(2);
  });

  it('conceals another organizer session and rejects STUDENT session updates', async () => {
    await api().patch('/api/events/3/sessions/5').set('Authorization', await bearer(10, UserRole.ORGANIZER))
      .send({ title: 'No access' }).expect(404);
    await api().patch('/api/events/2/sessions/1').set('Authorization', await bearer(30, UserRole.STUDENT))
      .send({ title: 'No access' }).expect(403);
  });

  it('returns 404 for a missing event and a session linked to a different parent event', async () => {
    const admin = await bearer(1, UserRole.ADMIN);
    await api().patch('/api/events/999/sessions/1').set('Authorization', admin).send({ title: 'No event' }).expect(404);
    await api().patch('/api/events/2/sessions/5').set('Authorization', admin).send({ title: 'Wrong parent' }).expect(404);
  });

  it('allows ORGANIZER creation, assigns ownership from req.user, and denies STUDENT creation', async () => {
    const response = await api().post('/api/events').set('Authorization', await bearer(10, UserRole.ORGANIZER))
      .send({
        title: 'Organizer-created event',
        description: 'Created for authorization coverage.',
        location: 'Campus Hall',
        eventDate: '2030-05-20T16:00:00.000Z',
        category: 'Workshop',
        isPublished: true,
      }).expect(201);
    expect(response.body.organizerId).toBe(10);

    await api().post('/api/events').set('Authorization', await bearer(30, UserRole.STUDENT))
      .send({
        title: 'Student-created event',
        description: 'Must be denied.',
        location: 'Campus Hall',
        eventDate: '2030-05-20T16:00:00.000Z',
        category: 'Workshop',
        isPublished: true,
      }).expect(403);
  });

  it('does not trust organizerId from create or update request bodies', async () => {
    const organizer = await bearer(10, UserRole.ORGANIZER);
    const body = {
      title: 'Attempted owner spoof',
      description: 'Must be rejected.',
      location: 'Campus Hall',
      eventDate: '2030-05-20T16:00:00.000Z',
      category: 'Workshop',
      isPublished: true,
      organizerId: 20,
    };
    await api().post('/api/events').set('Authorization', organizer).send(body).expect(400);
    await api().patch('/api/events/1').set('Authorization', organizer).send({ organizerId: 20 }).expect(400);
  });

  it('limits STUDENT event views to published events', async () => {
    const response = await api().get('/api/events').set('Authorization', await bearer(30, UserRole.STUDENT)).expect(200);
    expect(response.body.items.every((event: { isPublished: boolean }) => event.isPublished)).toBe(true);
    await api().get('/api/events/5').set('Authorization', await bearer(30, UserRole.STUDENT)).expect(404);
  });

  it('limits ORGANIZER lists to published events and events they own', async () => {
    const organizer = await bearer(10, UserRole.ORGANIZER);
    const ownDraft = await api().post('/api/events').set('Authorization', organizer).send({
      title: 'Organizer Draft',
      description: 'Private draft for its organizer.',
      location: 'Campus Hall',
      eventDate: '2030-05-20T16:00:00.000Z',
      category: 'Workshop',
      isPublished: false,
    }).expect(201);

    const response = await api().get('/api/events?limit=100').set('Authorization', organizer).expect(200);
    const eventIds = response.body.items.map((event: { id: number }) => event.id);
    expect(eventIds).toContain(4);
    expect(eventIds).toContain(ownDraft.body.id);
    expect(eventIds).not.toContain(5);
    expect(eventIds).not.toContain(8);
  });

  it('lets an owner delete their event', async () => {
    const organizer = await bearer(10, UserRole.ORGANIZER);
    const response = await api().delete('/api/events/6').set('Authorization', organizer).expect(200);
    expect(response.body.id).toBe(6);
    await api().get('/api/events/6').set('Authorization', organizer).expect(404);
  });

  it('allows ADMIN to delete any event and rejects deleting another organizer event', async () => {
    await api().delete('/api/events/4').set('Authorization', await bearer(10, UserRole.ORGANIZER)).expect(404);
    await api().delete('/api/events/4').set('Authorization', await bearer(1, UserRole.ADMIN)).expect(200);
  });

  it('validates actual poster content, resizes it, and serves it only to users who can view the event', async () => {
    const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#336699' } }).png().toBuffer();
    const organizer = await bearer(10, UserRole.ORGANIZER);
    const student = await bearer(30, UserRole.STUDENT);

    await api().post('/api/events/101/poster').set('Authorization', organizer)
      .attach('file', image, { filename: 'spoofed.jpg', contentType: 'image/jpeg' }).expect(400);
    const upload = await api().post('/api/events/101/poster').set('Authorization', organizer)
      .attach('file', image, { filename: 'poster.png', contentType: 'image/png' }).expect(201);
    expect(upload.body).toMatchObject({ eventId: 101 });
    expect(upload.body.posterFile).toMatch(/^[0-9]+-[a-f0-9]+\.png$/);

    await api().get('/api/events/101/poster').set('Authorization', student)
      .expect(200).expect('Content-Type', /image\/png/);
    await api().post('/api/events/101/poster').set('Authorization', await bearer(20, UserRole.ORGANIZER))
      .attach('file', image, { filename: 'poster.png', contentType: 'image/png' }).expect(404);
    await api().delete('/api/events/101').set('Authorization', organizer).expect(200);
  });

  it('returns the public health response and consistent API errors', async () => {
    await api().get('/api/health').expect(200, { status: 'ok' });
    const response = await api().get('/api/events/not-an-id')
      .set('Authorization', await bearer(1, UserRole.ADMIN)).expect(400);
    expect(response.body).toMatchObject({ statusCode: 400, message: expect.any(String), path: '/api/events/not-an-id' });
    expect(response.body.requestId).toEqual(expect.any(String));
  });
});
