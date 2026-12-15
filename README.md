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

   - `VITE_API_ADAPTER` — Customer portal backend adapter: `express` (default development stand-in) or `frappe`.
   - `VITE_API_BASE_URL` — Base URL for the customer portal API (for example `http://localhost:5000/api`). In local Vite development (`npm run dev`), it defaults to `http://localhost:5000/api` when unset. Production builds require `VITE_API_BASE_URL` to be set.
   - `VITE_FRAPPE_SITE_URL` — Frappe site origin for `/dashboards` (leave blank when served from the Frappe site origin).
   - `VITE_FRAPPE_DEMO_MODE` — Set to `true` for sample mode on `/dashboards` or `false` to connect to Frappe.
   - `VITE_BASE_PATH` — Base public path (defaults to `/`; `npm run build:frappe` sets `/dashboards/`).

3. Start the development server:

   ```bash
   npm run dev
   ```

   Open `http://localhost:5173`.

## Production Build

Build the frontend bundle (set `VITE_API_BASE_URL` in your environment or `.env.production` for customer portal deployments):

```bash
cd frontend
npm run build
```

For deploying the DSA analytics dashboard inside Frappe under `/dashboards/` (set `VITE_API_ADAPTER=frappe`, or set `VITE_API_BASE_URL` if also using Express):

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
