# FinConnect

Frontend web application for FinConnect built with Vue 3, Vite, and Tailwind CSS 4:
- **Customer portal** (`/login`, `/register`, `/forgot-password`, `/verify-registration-otp`, `/dashboard`, `/enquiries/new`, `/enquiries/:id`)
- **DSA analytics dashboard** (`/dashboards`, connecting to a Frappe / ERPNext site or running in sample mode; see [frontend/README.md](frontend/README.md) for Frappe deployment details)

## Prerequisites

- Node.js 20.19+ or 22.12+
- npm

## Frontend Setup

1. Install dependencies:

   ```bash
   cd frontend
   npm ci
   ```

2. Configure environment variables by copying `frontend/.env.example` to `frontend/.env.local`:

   - `VITE_API_ADAPTER` — Customer portal backend adapter: `frappe` (default) or `mock` (in-memory seeded demo data).
   - `VITE_FRAPPE_SITE_URL` — Optional Frappe site origin (leave blank when using the Vite dev proxy or serving from Frappe).
   - `VITE_DEV_FRAPPE_URL` — Upstream Frappe dev server URL proxied for `/api` in `npm run dev` (defaults to `http://127.0.0.1:8001`).
   - `VITE_DEV_FRAPPE_SITE` — `Host` header forwarded by the `/api` dev proxy (defaults to `dsaloan.local`).
   - `VITE_FRAPPE_DEMO_MODE` — Set to `true` for sample mode on `/dashboards` or `false` to connect to Frappe.
   - `VITE_BASE_PATH` — Base public path (defaults to `/`; `npm run build:portal` sets `/portal/`, `npm run build:frappe` sets `/dashboards/`).

3. Start the development server:

   ```bash
   npm run dev
   ```

   Open `http://localhost:5173`.

## Production Build

Build the frontend bundle for Frappe portal hosting under `/portal/`:

```bash
cd frontend
npm run build:portal
```

Or build with default `/` base path (or `VITE_API_ADAPTER=mock` for a static in-memory demo):

```bash
cd frontend
npm run build
```

For building the `/dashboards/` analytics bundle:

```bash
cd frontend
npm run build:frappe
```

## Running Frontend Tests

Frontend tests mock the API and browser storage and do not require a running backend or database:

```bash
cd frontend
npm ci
npm test
```
