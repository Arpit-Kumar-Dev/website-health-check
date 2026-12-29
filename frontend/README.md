# AuditPro React Frontend

React/Vite website for the AuditPro backend supplied with this project.

## Run

```bash
npm install
npm run dev
```

The Vite dev server proxies `/api` and `/health` to `http://localhost:5000`.

Set a custom API URL with:

```env
VITE_API_URL=https://your-api.example.com
VITE_API_PROXY=http://localhost:5000
```

## Main flows

- Public landing page inspired by the supplied Figma screenshots.
- Guest audit flow: `/new-audit` → `/progress/:id` → `/results/:id`.
- Logged-in dashboard/history.
- Results tabs for Overview, Performance, SEO, Accessibility, Best Practices, Pages and Insights.
- Page-level detail routes: `/results/:id/pages/:pageId`.
- Admin portal under `/admin` with overview, audit explorer, users/guests, blog CMS and system page.

The UI is intentionally built without a component framework so the dark AuditPro design can be tuned directly in `src/styles.css`.
