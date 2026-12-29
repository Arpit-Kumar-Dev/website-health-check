# AuditPro Full-Stack Build

This package contains:

- `website-audit-backend/` — Express + Sequelize + PostgreSQL + Lighthouse backend, extended for full-site crawling and page-level reports.
- `auditpro-frontend/` — React + Vite website matching the supplied AuditPro dark/red Figma direction, plus an admin portal designed from the backend capabilities.

## User experience

The main public flow is:

`Landing page → New Audit → Crawl / Lighthouse progress → Site-wide Results`

The results workspace contains:

- Overview
- Performance
- SEO
- Accessibility
- Best Practices
- Pages
- Insights

The Pages tab lists every discovered same-origin HTML page and opens a page-specific report with mobile/desktop scores and Core Web Vitals.

## Full-site crawling

Pasting `https://example.com` no longer means “audit only the homepage”. The backend creates a crawl queue beginning at the submitted URL, follows internal same-origin links, deduplicates them, skips non-HTML resources and state-changing paths, validates public targets and redirects, stores discovered pages in PostgreSQL and then runs Lighthouse for each crawlable page.

There is a server safety limit so a very large website does not create an uncontrolled number of Chrome processes. Defaults:

```env
DEFAULT_MAX_PAGES=25
MAX_CRAWL_PAGES=50
```

The frontend exposes 10, 25 and 50 page choices. A production deployment should move the worker to BullMQ/SQS and add concurrency/rate controls.

## Admin portal

The admin UI is intentionally broader than the supplied user Figma because the backend already exposes the operational data required by a real control plane.

It includes:

- Overview KPIs and 14-day audit activity
- Audit status distribution
- Platform score baseline
- Registered user management
- Guest/unregistered user view
- Audit explorer with filters
- Full audit detail, page/run inspection and lifecycle events
- Blog CMS
- System / production hardening notes

## Run locally

### Backend

```bash
cd website-audit-backend
npm install
cp .env.example .env
npm run dev
```

Requirements: Node 18+, PostgreSQL 13+, Chrome/Chromium and valid SMTP/JWT/database environment values.

### Frontend

```bash
cd auditpro-frontend
npm install
npm run dev
```

By default the Vite server proxies `/api` to `http://localhost:5000`.

## Important production note

The existing backend still starts `processAudit()` in-process after the request returns. For real traffic, move that worker to a queue. The current implementation is intentionally easy to run locally and demonstrates the full site-crawl data model and reporting flow without introducing a queue service yet.
