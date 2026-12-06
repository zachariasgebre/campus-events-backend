# Campus Events NestJS Backend

A learning-focused REST API for campus events. It uses NestJS with Express, in-memory event and user storage, DTO validation, request logging, JWT authentication, role authorization, resource ownership policies, and response timing.

## Install and run

```bash
npm install
Copy-Item .env.example .env
```

Set distinct, long, random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values in `.env` before starting the server. Never commit `.env` or real secrets. Then run:

```bash
npm run start:dev
```

The API listens at `http://localhost:3001/api`; Swagger UI is at `http://localhost:3001/api/docs`. Access tokens expire after 15 minutes and refresh tokens after 7 days. In-memory users and event data reset when the process restarts; this is a learning project, not production persistence.

## JWT authentication flow

- `POST /api/auth/register` accepts an email and 8–64 character password, hashes it using Argon2id, and returns only public user fields. New accounts receive the `STUDENT` role; registration does not accept client-selected roles.
- `POST /api/auth/login` verifies the password hash and returns `accessToken`, `refreshToken`, and a safe user object. Unknown email and wrong password return the same 401 message.
- `POST /api/auth/refresh` accepts the current refresh token, verifies its signature and stored Argon2 hash, then rotates it and returns a new pair. Reusing an old token fails.
- `GET /api/auth/me` returns the authenticated user from `req.user`.
- `POST /api/auth/logout` clears the stored refresh-token hash. An already issued access token may remain valid until its 15-minute expiry.

Access and refresh JWTs use separate secrets and HS256. The access payload contains user ID, email, and roles; the refresh payload contains only the user ID. Registration always assigns `STUDENT`. Roles are server-controlled; never add a public role assignment field.

## Authorization rules

Roles are `ADMIN`, `ORGANIZER`, and `STUDENT`.

- **ADMIN** can create, view, update, and delete any event and manage sessions under any event.
- **ORGANIZER** can create events and manage only events and sessions they own.
- **STUDENT** can view only published events and their sessions; event and session mutations return 403.
- Event owners are represented by `organizerId`. New event ownership is set from authenticated `req.user.id`; request bodies cannot set or change it.
- Before a session update, the service checks that the session exists and belongs to the event in the URL.
- An organizer accessing another organizer's event or session gets 404 to conceal resource existence. A student attempting to modify an existing visible resource gets 403. Missing events/sessions and mismatched event/session IDs return 404.

The controller uses an authorization guard and reusable `EventPolicy`; the service repeats the ownership checks before changing data. This keeps the invariant enforced even when a service method is called outside the HTTP controller.

## Optional extras

Poster upload is available at `POST /api/events/:id/poster` with multipart field `file`. JPEG and PNG images up to 5 MB are accepted, stored under server-generated names in `./uploads`, and served through the authorization-checked `GET /api/events/:id/poster` route. Uploads use memory storage until the service verifies ownership. Old posters are removed on replacement and event deletion.

Event update notifications are sent to the event organizer when SMTP is configured. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_FROM` in `.env`. The app does not send email when `SMTP_HOST` is empty. Mail delivery failures are logged and do not undo updates.

Rate limits use in-memory counters. The default is 100 requests per minute, login is limited to 5, event writes to 30, and poster uploads to 10. `GET /api/health` is public and skips throttling. Counters reset when the server restarts.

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
| `GET /api/events` | Bearer access token | Filter, sort, and paginate; students see published events only |
| `GET /api/events/upcoming` | Bearer access token | Upcoming visible events |
| `GET /api/events/:id` | Bearer access token | One visible event |
| `GET /api/events/:id/sessions` | Bearer access token | Sessions for a visible event |
| `POST /api/events` | ADMIN or ORGANIZER | Create; owner comes from `req.user.id` |
| `PATCH /api/events/:id` | ADMIN or owning ORGANIZER | Update event |
| `DELETE /api/events/:id` | ADMIN or owning ORGANIZER | Delete event and its sessions |
| `PATCH /api/events/:id/sessions/:sessionId` | ADMIN or owning ORGANIZER | Update a session under that event |

List query parameters: `category`, `isPublished` (`true`/`false`), `sortBy` (`eventDate`, `title`, `category`), `order` (`asc`, `desc`), positive integer `page`, and `limit` (1–100). Defaults are page 1 and limit 10.

Swagger uses one Bearer-authenticated document at `/api/docs`. See [requests.http](requests.http) for authentication examples and [screenshots/README.md](screenshots/README.md) for the prior JWT evidence.

## Validation and request lifecycle

The global ValidationPipe transforms DTOs, rejects unknown properties, and validates registration, login, refresh, event bodies, and list filters. IDs and pagination use integer parsing. Request handling is:

`Middleware → Global JWT guard → Resource policy guard → Interceptor → Pipes → Controller → Service policy check`

The middleware logs every request and sets an `x-request-id`; the timing interceptor logs event request duration. Only register, login, and refresh bypass the global JWT guard.

## Testing

Run the test suites with:

```bash
npm run build
npm run test:e2e
```

The authentication suite covers registration, credential failures, tokens, refresh rotation, and logout. The authorization suite covers allowed admin/owner updates, cross-owner 404, student 403, parent-session matching, create/delete permissions, published-only student reads, and body owner spoofing.
