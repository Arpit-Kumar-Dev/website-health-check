# Website Audit Backend

Express + Sequelize + **PostgreSQL (the only database)**.

- Guest-first Lighthouse audits (mobile + desktop) with email report and account claim
- **Admin portal API**: registered users, unregistered (guest) users, the URLs they pasted, audits, blog management
- **Blog**: public read API for the website + admin CRUD
- No GA4, no AI recommendations, no MongoDB

---

## Table of contents

1. [Setup](#1-setup)
2. [Conventions](#2-conventions)
3. [Route summary](#3-route-summary)
4. [System](#4-system)
5. [Auth](#5-auth-apiauth)
6. [Audits (public / user)](#6-audits-apiaudits)
7. [Blog (public)](#7-blog-public-apiblogs)
8. [Admin portal](#8-admin-portal-apiadmin)
9. [Audit lifecycle](#9-audit-lifecycle)
10. [Database tables](#10-database-tables)
11. [Project structure](#11-project-structure)
12. [Production notes](#12-production-notes)

---

## 1. Setup

```bash
npm install
cp .env.example .env        # fill DB + SMTP + JWT_SECRET + ADMIN_* values
npm run dev                 # creates tables automatically (sequelize.sync)
npm run seed:admin          # creates the first admin + a sample blog post
npm run seed:demo           # optional: demo user + audit
```

Requirements: Node 18+, PostgreSQL 13+ (the `citext` extension is created automatically),
and Chrome/Chromium installed on the machine for Lighthouse.

Default local admin (from `.env`): `ADMIN_EMAIL` / `ADMIN_PASSWORD`. **Change these.**

---

## 2. Conventions

- Base URL: `http://localhost:5000` (all API routes start with `/api`).
- Bodies are JSON: send `Content-Type: application/json`.
- **Auth**: `Authorization: Bearer <authToken>` (token comes from login / verify-email).
- Roles: `user` and `admin`. Admin routes re-check the role in the database on every request.
- Errors: `{ "error": "message" }` with status `400` bad input, `401` no/invalid token,
  `403` not allowed, `404` not found, `409` conflict, `500` server error.
- Paginated lists accept `?page=1&limit=20` (limit max 100) and return
  `"pagination": { "total", "page", "limit", "totalPages" }`.

**Who is "registered" and "unregistered"?**
- **Registered** = a row in `users` (someone who created an account).
- **Unregistered** = someone who ran an audit as a guest and whose audit is still unclaimed
  (`audits.user_id IS NULL`), grouped by the email they typed. When that person registers and
  verifies the same email, their guest audits are claimed and they move to the registered list.

---

## 3. Route summary

| # | Method | URL | Access | Purpose |
|---|--------|-----|--------|---------|
| 1 | GET | `/health` | Public | Health check |
| 2 | POST | `/api/auth/register` | Public | Create account |
| 3 | POST | `/api/auth/verify-email` | Public | Verify email, claim guest audits |
| 4 | POST | `/api/auth/login` | Public | Login (users and admins) |
| 5 | GET | `/api/auth/me` | Logged in | Current user |
| 6 | POST | `/api/audits` | Public / optional login | Start an audit |
| 7 | GET | `/api/audits` | Logged in | My audit history |
| 8 | POST | `/api/audits/claim` | Logged in | Claim one audit with report token |
| 9 | GET | `/api/audits/:id/status` | Public | Progress polling |
| 10 | GET | `/api/audits/:id` | Owner / admin / report token | Audit + Lighthouse scores |
| 11 | GET | `/api/audits/:id/issues` | Owner / admin / report token | Failing checks |
| 12 | GET | `/api/blogs` | Public | List published posts |
| 13 | GET | `/api/blogs/categories` | Public | Categories with counts |
| 14 | GET | `/api/blogs/:slug` | Public | Read one post |
| 15 | GET | `/api/admin/dashboard/stats` | Admin | Counts for the dashboard |
| 16 | GET | `/api/admin/users/registered` | Admin | List registered users + their URLs |
| 17 | GET | `/api/admin/users/registered/:id` | Admin | One registered user + audits |
| 18 | PATCH | `/api/admin/users/registered/:id/role` | Admin | Make admin / remove admin |
| 19 | DELETE | `/api/admin/users/registered/:id` | Admin | Soft-delete a user |
| 20 | GET | `/api/admin/users/unregistered` | Admin | List guest users + their URLs |
| 21 | GET | `/api/admin/users/unregistered/audits?email=` | Admin | All audits of one guest email |
| 22 | GET | `/api/admin/audits` | Admin | All audits (filter guest/registered) |
| 23 | GET | `/api/admin/audits/:id` | Admin | Full audit incl. events + emails |
| 24 | DELETE | `/api/admin/audits/:id` | Admin | Delete audit and its data |
| 25 | GET | `/api/admin/blogs` | Admin | List all posts (any status) |
| 26 | POST | `/api/admin/blogs` | Admin | Create post |
| 27 | GET | `/api/admin/blogs/:id` | Admin | Get one post by id |
| 28 | PUT | `/api/admin/blogs/:id` | Admin | Update post |
| 29 | PATCH | `/api/admin/blogs/:id/status` | Admin | Publish / unpublish / archive |
| 30 | DELETE | `/api/admin/blogs/:id` | Admin | Delete post |

---

## 4. System

### GET `/health`
Response `200`: `{ "ok": true }`

---

## 5. Auth (`/api/auth`)

### POST `/api/auth/register`
Create a normal account (role is always `user`; admins are created with `npm run seed:admin` or promoted by an admin).

Body:
```json
{ "email": "jane@mail.com", "password": "min8chars", "username": "Jane", "marketing_opt_in": false, "terms_accepted": true }
```
`email`, `password` (min 8), `terms_accepted` are required.

Response `201`:
```json
{ "user": { "id": "uuid", "email": "jane@mail.com", "username": "Jane", "role": "user", "email_verified_at": null },
  "verificationToken": "<jwt>" }
```
`409` if the email already exists.
> In production, email `verificationToken` as a link instead of returning it (see [Production notes](#12-production-notes)).

### POST `/api/auth/verify-email`
Body: `{ "token": "<verificationToken>" }`
Marks the email verified and **claims every unclaimed guest audit made with that email**.

Response `200`: `{ "verified": true, "claimedAudits": 2, "authToken": "<jwt>" }`

### POST `/api/auth/login`
Works for users and admins. Body: `{ "email": "...", "password": "..." }`

Response `200`: `{ "authToken": "<jwt>", "user": { "id", "email", "username", "role", "email_verified_at" } }`
`401` for wrong credentials or a deleted account.

### GET `/api/auth/me`
Auth required. Response: `{ "user": { ... } }`

---

## 6. Audits (`/api/audits`)

### POST `/api/audits`  — Start Audit
No login needed (guest). If a Bearer token is sent, the audit is attached to that user immediately.

Body:
```json
{ "name": "Jane", "email": "jane@mail.com", "url": "https://example.com", "consent_accepted": true,
  "utm_source": "google", "utm_medium": "cpc", "utm_campaign": "launch" }
```
`name`, `email`, `url`, `consent_accepted` are required; `utm_*` optional.
Private/internal targets (localhost, 10.x, 192.168.x, 169.254.x ...) are rejected with `400`.

Response `202`:
```json
{ "auditId": "uuid", "status": "queued", "reportToken": "hex-string" }
```
Keep `auditId` to poll status; `reportToken` is the guest key (also emailed) to read the report later.

### GET `/api/audits/:id/status`
Public, progress screen polling.
```json
{ "id": "uuid", "status": "collecting", "progress_percent": 45, "failed_stage": null, "error_message": null,
  "lighthouse_status": "running", "created_at": "...", "started_at": "...", "completed_at": null }
```
`status`: `queued → collecting → processing → validating → complete | failed`

### GET `/api/audits/:id`
Audit + `lighthouseRuns` (mobile and desktop rows with scores, Core Web Vitals, byte weights, etc.).
Access: the owner (Bearer token), an admin, **or** anyone with the report token:
`GET /api/audits/:id?token=<reportToken>` (or header `x-report-token`). Otherwise `403`.
Heavy raw fields (`full_lhr`, network requests, screenshots) are not included.

### GET `/api/audits/:id/issues`
Same access rules. Failing Lighthouse checks (score < 0.9) for both devices, ordered by biggest savings first.
```json
{ "issues": [ { "device_preset": "mobile", "category": "performance", "lh_audit_id": "render-blocking-resources",
                "title": "...", "score": "0.000", "display_value": "...", "savings_ms": "540", "savings_bytes": null, "details": {} } ] }
```

### GET `/api/audits`
Auth required. Logged-in user's audit history (newest first) with per-device scores.
`{ "audits": [ ... ] }`

### POST `/api/audits/claim`
Auth required. Fallback when the user registered with a different email than the one used for the audit.
Body: `{ "report_token": "<token from the email link>" }`
Response: `{ "claimed": true, "auditId": "uuid" }` — `400` if the token is invalid or the audit is already claimed.

---

## 7. Blog (public, `/api/blogs`)

Only posts with `status = published` and `published_at <= now` are visible here.

### GET `/api/blogs`
Query: `page`, `limit` (default 9, max 50), `category`, `tag`, `search` (title/excerpt).
```json
{ "posts": [ { "id": "uuid", "title": "...", "slug": "...", "excerpt": "...", "cover_image_url": "...",
               "category": "Performance", "tags": ["speed"], "reading_time_min": 3,
               "published_at": "...", "created_at": "...", "author": { "id": "uuid", "username": "Admin" } } ],
  "pagination": { "total": 1, "page": 1, "limit": 9, "totalPages": 1 } }
```
List items do not include `content`.

### GET `/api/blogs/categories`
`{ "categories": [ { "category": "Performance", "count": 4 } ] }`

### GET `/api/blogs/:slug`
Full post (including `content`, `meta_title`, `meta_description`, `view_count`). `404` if missing or not published.
Each read increments `view_count`.

---

## 8. Admin portal (`/api/admin`)

**Every route below needs** `Authorization: Bearer <admin authToken>`
(`401` = no token, `403` = logged in but not an admin). Get the token from `POST /api/auth/login`.

### 8.1 Dashboard

#### GET `/api/admin/dashboard/stats`
```json
{ "registeredUsers": 12, "unregisteredUsers": 30, "totalAudits": 80, "auditsLast7Days": 14,
  "auditsByStatus": { "complete": 70, "failed": 5, "queued": 5 },
  "blogsByStatus": { "published": 6, "draft": 2 } }
```

### 8.2 Registered users

#### GET `/api/admin/users/registered`
Query: `page`, `limit`, `search` (email/username), `verified=true|false`.
Each user includes the URLs they pasted:
```json
{ "users": [ {
    "id": "uuid", "email": "jane@mail.com", "username": "Jane", "role": "user",
    "email_verified_at": "...", "registered_at": "...", "last_login_at": "...",
    "total_audits": 2,
    "urls": [ { "audit_id": "uuid", "url": "https://example.com", "hostname": "example.com",
                "status": "complete", "created_at": "..." } ]
  } ],
  "pagination": { "total": 12, "page": 1, "limit": 20, "totalPages": 1 } }
```

#### GET `/api/admin/users/registered/:id`
One user with all their audits and Lighthouse scores per device. `404` if not found.

#### PATCH `/api/admin/users/registered/:id/role`
Body: `{ "role": "admin" }` or `{ "role": "user" }`. You cannot remove your own admin role.
Response: `{ "id", "email", "role" }`

#### DELETE `/api/admin/users/registered/:id`
Soft delete (`deleted_at` set). The user can no longer log in; their audits are kept.
Response: `{ "deleted": true, "id": "uuid" }`. You cannot delete yourself.

### 8.3 Unregistered (guest) users

#### GET `/api/admin/users/unregistered`
Guests grouped by email (case-insensitive), with every URL they pasted.
Query: `page`, `limit`, `search` (email / name / URL).
```json
{ "users": [ {
    "email": "guest1@mail.com", "name": "Guest One", "total_audits": 2,
    "first_audit_at": "...", "last_audit_at": "...",
    "urls": [ { "audit_id": "uuid", "url": "https://siteB.com", "hostname": "siteb.com",
                "status": "failed", "created_at": "..." } ]
  } ],
  "pagination": { "total": 30, "page": 1, "limit": 20, "totalPages": 2 } }
```

#### GET `/api/admin/users/unregistered/audits?email=guest1@mail.com`
All audits (with per-device scores) for one guest email. `400` if `email` is missing, `404` if none.
```json
{ "email": "guest1@mail.com", "total_audits": 2, "audits": [ { "id": "uuid", "target_url": "...", "status": "complete", "lighthouseRuns": [] } ] }
```

### 8.4 Audits

#### GET `/api/admin/audits`
Every audit from registered users and guests.
Query: `page`, `limit`, `status` (`queued|collecting|processing|validating|complete|failed`),
`type=guest|registered`, `search` (URL / email / name), `from`, `to` (ISO dates).
Each item includes `requester_name`, `requester_email`, `target_url`, `user_type` (`guest` | `registered`),
`user` (null for guests) and `lighthouseRuns` scores.

#### GET `/api/admin/audits/:id`
Full audit: user, Lighthouse runs (without raw payloads), status `events` timeline and `emailDeliveries`.

#### DELETE `/api/admin/audits/:id`
Deletes the audit and, by cascade, its Lighthouse runs, checks, events and email records.
Response: `{ "deleted": true, "id": "uuid" }`

### 8.5 Blog management

Post fields: `title` (required), `content` (required, HTML or Markdown), `excerpt`, `cover_image_url`,
`category`, `tags` (array or comma-separated string), `status` (`draft` | `published` | `archived`),
`meta_title`, `meta_description`, `slug` (optional; auto-generated from title and made unique),
`published_at` (optional; set automatically when published; a future date = scheduled).
`reading_time_min` is calculated automatically.

#### GET `/api/admin/blogs`
Query: `page`, `limit`, `status`, `search` (title/slug). Returns all statuses (with `status`, `view_count`, `updated_at`).

#### POST `/api/admin/blogs`
Body example:
```json
{ "title": "10 Ways To Speed Up Your Site", "content": "<p>...</p>", "excerpt": "Short summary",
  "category": "Performance", "tags": ["speed", "lighthouse"], "status": "draft",
  "cover_image_url": "https://cdn.example.com/cover.jpg" }
```
Response `201`: the created post (slug e.g. `10-ways-to-speed-up-your-site`).

#### GET `/api/admin/blogs/:id`
One post by id (any status).

#### PUT `/api/admin/blogs/:id`
Partial update: send only the fields to change. The slug does **not** change when the title changes
(so public URLs stay stable); send `slug` to change it deliberately.

#### PATCH `/api/admin/blogs/:id/status`
Body: `{ "status": "published" }` — publish, unpublish (`draft`) or `archived`.
The first publish sets `published_at`.

#### DELETE `/api/admin/blogs/:id`
Response: `{ "deleted": true, "id": "uuid" }`

---

## 9. Audit lifecycle

1. Visitor pastes a URL, name and email → `POST /api/audits` → row in `audits` (`queued`), `user_id = NULL`.
2. Worker (`services/audit.service.js`): `collecting` (Lighthouse mobile + desktop) → `processing` → `validating` → `complete`.
   Any error → `failed` with `failed_stage` + `error_message` and a failure email.
3. Report email is sent with a link containing the `report_token` and a "Register" call to action.
4. Visitor registers and verifies the same email → all unclaimed audits for that email get `user_id`.
5. The user sees history at `GET /api/audits`; admins see everyone under `/api/admin/*`.

## 10. Database tables

All in PostgreSQL (created automatically by `sequelize.sync`):

| Table | Purpose |
|-------|---------|
| `users` | Accounts (`role`: user/admin, soft delete via `deleted_at`) |
| `audits` | Every audit request; `user_id` NULL = guest |
| `audit_events` | Lifecycle log per audit |
| `email_deliveries` | Report / reminder / failure emails |
| `lighthouse_runs` | One row per device (mobile/desktop): scores, metrics, and the full raw report in `full_lhr` (JSONB) |
| `lighthouse_audit_items` | Every individual Lighthouse check per run |
| `blog_posts` | Blog content |

## 11. Project structure

```
server.js
config/        database.js
models/        User, Audit, AuditEvent, EmailDelivery, LighthouseRun, LighthouseAuditItem, BlogPost, index
services/      audit.service, lighthouse.service, email.service, claim.service
controllers/   auth, audit, admin, blog
routes/        auth, audit, blog, admin, index
middlewares/   auth (optionalAuth, requireAuth, requireAdmin), errorHandler
utils/         url (SSRF guard), token, password, slug, pagination
seeders/       admin-seed.js, demo-seed.js
```

## 12. Production notes

- Audits currently run in the API process right after `POST /api/audits` returns. Move `processAudit()` to a real queue
  (BullMQ / SQS) and store the id in `audits.queue_job_id`.
- Send `verificationToken` by email instead of returning it from `/register`.
- Add rate limiting + CAPTCHA on `POST /api/audits` and `/api/auth/*`.
- `full_lhr` can be large; if the table grows fast, move raw reports to object storage and keep the URL in `raw_report_url`.
- Set a strong `JWT_SECRET`, change the seeded admin password, and restrict CORS to your frontend origin.
- `sequelize.sync({ alter: true })` is convenient for development; use migrations (`migrations/`) for production.

---

## 13. Full-site crawling (AuditPro UI mode)

The audit worker now supports site-wide crawling instead of only auditing the exact URL pasted by the user.

### How it works

1. The submitted URL becomes the crawl seed.
2. The crawler follows `http`/`https` links that stay on the same origin.
3. URL fragments and common tracking parameters (`utm_*`, `fbclid`, `gclid`, etc.) are removed before deduplication.
4. Non-HTML resources (images, fonts, PDFs, JS/CSS bundles, archives, media files, etc.) are skipped.
5. Public-target validation runs before every crawl request and redirects are validated manually before they are followed.
6. Every discovered page is stored in `audit_pages`.
7. Lighthouse runs are stored against the page using `lighthouse_runs.page_id`, allowing one mobile + one desktop run per page.

The worker intentionally has a safety cap. Defaults are controlled with `DEFAULT_MAX_PAGES=25` and `MAX_CRAWL_PAGES=50` so a large site does not accidentally create hundreds of concurrent Chrome sessions. The frontend exposes 10 / 25 / 50 page choices.

`quick` audits intentionally reduce scope to one mobile run on the submitted URL. `standard` audits crawl the same-origin site and use the selected device profile (default: both). `custom` audits use the exact device/crawl settings provided by the client.

### New API routes

- `GET /api/audits/:id/pages?page=1&limit=50` — page-level audit results.
- `GET /api/audits/:id/pages/:pageId` — one discovered page with its Lighthouse runs.

### Data model additions

- `audit_pages` — discovered page, crawl state, title, HTTP status, canonical URL and crawl metadata.
- `lighthouse_runs.page_id` — associates each Lighthouse result with the page that was audited.

The original audit-level Lighthouse fields are retained for compatibility.
