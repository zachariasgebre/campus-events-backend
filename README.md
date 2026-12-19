# Campus Events NestJS Backend

A learning-focused REST API for campus events. It uses NestJS with Express, in-memory event and user storage, DTO validation, request logging, JWT authentication, role authorization, resource ownership policies, response timing, image processing, WebSockets, and an optional AI integration.

## Install and run

```bash
npm install
Copy-Item .env.example .env
```

Set distinct, long, random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values in `.env` before starting the server. Never commit `.env` or real secrets. Then run:

```bash
npm run start:dev
```

To start with local demo accounts for role testing, use `npm run start:dev:seed` instead. It creates these in-memory accounts at startup:

| Role | Email | Password |
| --- | --- | --- |
| ADMIN | `admin@campus.local` | `CampusAdmin123!` |
| ORGANIZER | `organizer@campus.local` | `CampusOrganizer123!` |

Log in through `POST /api/auth/login` in Swagger and use the returned `accessToken` with **Authorize**. These fixed credentials are for local development only. The seeded users and all other in-memory data are recreated when the server starts; regular `npm run start:dev` does not create them.

The demo organizer receives user ID `2`. Seeded sample events belong to organizer IDs `10` and `20`, so the demo account can view published samples but cannot manage them. Create an event while logged in as the demo organizer to get an event it owns.

The API listens at `http://localhost:3001/api`; Swagger UI is at `http://localhost:3001/api/docs`. Access tokens expire after 15 minutes and refresh tokens after 7 days. In-memory users and event data reset when the process restarts; this is a learning project, not production persistence.

## NestJS modules

`AuthModule` handles registration, login, JWTs, refresh, and logout. `EventsModule` provides event and session routes with authorization in `EventsService` and `EventPolicy`. `UsersModule` returns the authenticated user's safe profile. `AiModule` provides the AI description helper. Each of these feature modules has its own controller and service. `MailModule` and the shared `common` components support email and request processing.

## JWT authentication flow

- `POST /api/auth/register` accepts an email and 8–64 character password, hashes it using bcrypt, and returns only public user fields. New accounts receive the `STUDENT` role; registration does not accept client-selected roles.
- `POST /api/auth/login` verifies the password hash and returns `accessToken`, `refreshToken`, and a safe user object. Unknown email and wrong password return the same 401 message.
- `POST /api/auth/refresh` accepts the current refresh token, verifies its signature and stored bcrypt hash, then rotates it and returns a new pair. Reusing an old token fails.
- `GET /api/auth/me` returns the authenticated user from `req.user`.
- `POST /api/auth/logout` clears the stored refresh-token hash. An already issued access token may remain valid until its 15-minute expiry.

Access and refresh JWTs use separate secrets and HS256. The access payload contains user ID, email, and roles; the refresh payload contains only the user ID. Registration always assigns `STUDENT`. Roles are server-controlled; never add a public role assignment field.

## Authorization rules

Roles are `ADMIN`, `ORGANIZER`, and `STUDENT`.

- **ADMIN** can create, view, update, and delete any event and manage sessions under any event.
- **ORGANIZER** can view published events and their own unpublished events. They can create events and manage only events and sessions they own.
- **STUDENT** can view only published events and their sessions; event and session mutations return 403.
- Event owners are represented by `organizerId`. New event ownership is set from authenticated `req.user.id`; request bodies cannot set or change it.
- Before a session update, the service checks that the session exists and belongs to the event in the URL.
- An organizer attempting to manage another organizer's event or session gets 404 to conceal resource existence. A student attempting to modify an existing visible resource gets 403. Missing events/sessions and mismatched event/session IDs return 404.

The controller uses an authorization guard and reusable `EventPolicy`; the service repeats the ownership checks before changing data. This keeps the invariant enforced even when a service method is called outside the HTTP controller.

## Optional extras

Poster upload is available at `POST /api/events/:id/poster` with multipart field `file`. JPEG and PNG images up to 5 MB are accepted, stored under server-generated names in `./uploads`, and served through the authorization-checked `GET /api/events/:id/poster` route. Uploads use memory storage until the service verifies ownership. Sharp decodes each image, checks the actual format and resizes it within 1600 by 1600 pixels. Old posters are removed on replacement and event deletion.

Event update notifications are sent to the event organizer when SMTP is configured. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_FROM` in `.env`. The app does not send email when `SMTP_HOST` is empty. Mail delivery failures are logged and do not undo updates.

Rate limits use in-memory counters. The default is 100 requests per minute, login is limited to 5, event writes to 30, and poster uploads to 10. `GET /api/health` is public and skips throttling. Counters reset when the server restarts.

The WebSocket server uses the `/events` namespace. Clients receive `event.changed` notifications when events are created, updated, or deleted. `POST /api/ai/event-description` generates an event description suggestion for ADMIN and ORGANIZER users. It requires `AI_API_KEY`, supports an OpenAI-compatible endpoint through `AI_API_URL`, uses `AI_MODEL`, and times out after 10 seconds.

## Security decisions

- JWT access and refresh tokens use separate secrets. Passwords use bcrypt hashes. Refresh tokens are first reduced to a SHA-256 digest and that digest is stored as a bcrypt hash, avoiding bcrypt's input-length limit. Responses omit password and refresh hashes.
- DTO validation rejects unknown fields, including client-supplied ownership fields. Services check event ownership using the authenticated user ID.
- Rate limits reduce login guessing and write or upload bursts. Helmet sets HTTP security headers, and CORS is restricted to `FRONTEND_ORIGIN`.
- Uploads are size limited, decoded and format checked with Sharp, resized, assigned server-generated filenames, and served through an authorization-checked route. The uploads directory is not exposed as a static folder.
- SMTP and AI credentials come from environment variables. Do not put real credentials in source control. AI calls have a timeout and mapped failure responses.
- Users, events, sessions, and rate limit counters are in memory. Restarting the API clears them, and multiple instances would need shared storage.

Resource updates use a role-only `RolesGuard` followed by service-level `EventPolicy` checks. ADMIN can manage all events, ORGANIZER can manage only events where `req.user.id` matches `organizerId`, and STUDENT can read published events only. A different organizer receives 404 to conceal the event, while a student receives 403 because their role forbids writes. Session updates apply the same ownership rule through the parent event. Run `npm run build`, `npm test -- --runInBand`, and `npm run test:e2e -- --runInBand` to verify the API and policy.

Seed event ownership uses organizer IDs 10 and 20. The e2e authorization suite signs role-specific access tokens with the test JWT secret; no public endpoint allows callers to assign themselves privileged roles.

## API routes

| Method and route | Access | Behavior |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Create a student account (201); duplicate email returns 409 |
| `POST /api/auth/login` | Public | Validate credentials and return tokens (200) |
| `POST /api/auth/refresh` | Public | Rotate a refresh token (200) |
| `GET /api/auth/me` | Bearer access token | Return current user |
| `POST /api/auth/logout` | Bearer access token | Clear refresh session |
| `GET /api/users/me` | Bearer access token | Return the authenticated user's safe profile |
| `GET /api/events` | Bearer access token | Filter, sort, and paginate; students see published events, organizers see published and owned events, admins see all |
| `GET /api/events/upcoming` | Bearer access token | Upcoming visible events |
| `GET /api/events/:id` | Bearer access token | One published event, or an unpublished event owned by the organizer or viewed by an admin |
| `GET /api/events/:id/sessions` | Bearer access token | Sessions for a visible event |
| `POST /api/events` | ADMIN or ORGANIZER | Create; owner comes from `req.user.id` |
| `PATCH /api/events/:id` | ADMIN or owning ORGANIZER | Update event |
| `DELETE /api/events/:id` | ADMIN or owning ORGANIZER | Delete event and its sessions |
| `PATCH /api/events/:id/sessions/:sessionId` | ADMIN or owning ORGANIZER | Update a session under that event |
| `POST /api/events/:id/poster` | ADMIN or owning ORGANIZER | Upload a validated and resized poster |
| `GET /api/events/:id/poster` | Users allowed to view the event | Return its poster |
| `POST /api/ai/event-description` | ADMIN or ORGANIZER | Generate an event description suggestion |
| `GET /api/health` | Public | Health check |
| Socket.IO `/events` | WebSocket client | Receive `event.changed` notifications |

List query parameters: `category`, `isPublished` (`true`/`false`), `sortBy` (`eventDate`, `title`, `category`), `order` (`asc`, `desc`), positive integer `page`, and `limit` (1–100). Defaults are page 1 and limit 10.

Swagger uses one Bearer-authenticated document at `/api/docs`. See [requests.http](requests.http) for authentication examples and [screenshots/README.md](screenshots/README.md) for the prior JWT evidence.

## Validation and request lifecycle

The global ValidationPipe transforms DTOs, rejects unknown properties, and validates registration, login, refresh, event bodies, AI prompts, and list filters. IDs and pagination use integer parsing. Request handling is:

`Middleware → Throttler guard → Global JWT guard → Route role guard → Interceptor and pipes → Controller → Service policy check`

The middleware logs every request and sets an `x-request-id`; the timing interceptor logs request duration. A global exception filter returns one consistent JSON error format. Helmet adds common security headers. Only register, login, refresh, and health bypass the global JWT guard.

## Testing

Run the test suites with:

```bash
npm run build
npm run test:e2e
```

The authentication suite covers registration, credential failures, tokens, refresh rotation, and logout. The authorization suite covers allowed admin/owner updates, cross-owner 404, student 403, parent-session matching, create/delete permissions, published-only student reads, and body owner spoofing.
