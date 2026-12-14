# FinConnect DSA Analytics

Responsive Vue 3 dashboard frontend for a Direct Selling Agent (DSA) workspace. The app can run in sample mode for demos or connect to a Frappe / ERPNext site for role-aware dashboard data.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- A Frappe site for live data. A custom `dsa_dashboards` app is needed for the preferred persona context method.

## Local development

```bash
npm ci
npm run dev
```

Open the Vite URL, then visit `/dashboards`. Localhost defaults to sample mode. Open **Connection settings** to switch to Frappe or select sample mode explicitly.

To connect to an external Frappe site, copy `.env.example` to `.env.local`, set `VITE_FRAPPE_SITE_URL`, and set `VITE_FRAPPE_DEMO_MODE=false`. The API secret entered in the settings panel stays in memory for the current page session. The site URL and API key are stored only when **Remember site URL and API key** is checked.

## Production build

Build for a root-hosted frontend:

```bash
npm run build
```

Build for the Frappe `/dashboards/` route:

```bash
npm run build:frappe
```

The production files are written to `dist/`. To deploy inside a custom Frappe app, copy the contents of `dist/` into `dsa_dashboards/www/dashboards/` and serve the app at `/dashboards`. Set `VITE_FRAPPE_DEMO_MODE=false` for production builds so the UI starts with the Frappe session instead of sample data.

When hosting the frontend on a different origin, add that exact origin to the Frappe site's `site_config.json`:

```json
{
  "allow_cors": ["https://your-frontend-domain"]
}
```

Same-origin deployment does not need a CORS exception.

## Frappe integration

The frontend uses the current Frappe session with `credentials: include`. It first requests `frappe.auth.get_logged_user`, then the optional `dsa_dashboards.api.get_persona_context` method. When the custom persona method is unavailable, it falls back to Frappe role lookup and the local persona map in `src/data/dsaDashboards.js`.

Dashboard, Number Card, and Dashboard Chart resources are loaded through the Frappe REST API. Number card and chart documents are cached for the page session; values reload when filters change, the Refresh button is pressed, or the visible page reaches the five-minute refresh interval. Each widget handles its own permission, empty, and network errors.

Frappe must enforce record access and the personal owner/partner filters server-side. Frontend persona filtering is a presentation rule, not a replacement for Frappe role permissions. The custom `get_persona_context` method, persona DocType, dashboard fixtures, and server-side permissions are provided by the Frappe app and are not bundled in this frontend repository.

## Project layout

- `src/views/DSADashboardsView.vue` — dashboard shell, filters, charts, sample mode, settings, and persona navigation.
- `src/data/dsaDashboards.js` — dashboard layouts, sample metrics, charts, and persona map.
- `src/services/frappeDashboardApi.js` — Frappe REST client and document cache.
- `src/router/index.js` — `/dashboards` route.
- `public/favicon.svg` — FinConnect app icon.
