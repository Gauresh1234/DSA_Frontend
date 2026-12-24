# FinConnect

Frontend web application for FinConnect built with Vue 3, Vite, and Tailwind CSS 4:
- **Customer portal v1** (`/register`, `/verify-registration-otp`, `/login`, `/forgot-password`, `/dashboard`, `/profile`, `/enquiries/new`, `/enquiries/:id`, `/terms`, `/privacy`, `/help`)
- **DSA analytics dashboard** (`/dashboards`, connecting to Frappe / ERPNext or running in sample mode; see [frontend/README.md](frontend/README.md))

## Prerequisites

- Node.js 20.19+ or 22.12+
- npm

## Frontend Setup

1. Install dependencies:

   ```bash
   cd frontend
   npm ci
   ```

2. Configure environment variables (`frontend/.env.example` -> `frontend/.env.local`):

   - `VITE_API_ADAPTER` — Customer portal API adapter: `frappe` (default) or `mock` (in-memory seeded demo data with `demo@example.com` / `Demo-Pass-2026`).
   - `VITE_FRAPPE_SITE_URL` — Optional Frappe site origin. Leave empty in local development so browser requests use `http://localhost:5173/api/...` via the Vite proxy, or when bundled into Frappe under `/customer/`.
   - `VITE_DEV_FRAPPE_URL` — Upstream Frappe server proxied by Vite for `/api` in `npm run dev` (default `http://127.0.0.1:8001`).
   - `VITE_DEV_FRAPPE_SITE` — `Host` header injected on `/api` proxy requests (default `dsaloan.local`).
   - `VITE_FRAPPE_DEMO_MODE` — Controls initial sample mode on `/dashboards` (`false` connects to live Frappe, `true` shows sample data).
   - `VITE_BASE_PATH` — App base path (`/` in dev; `build:customer` overrides to `/customer/`).

## Running Modes

### 1. Mock mode (standalone frontend demo / QA without Frappe)

In `frontend`:

```bash
# PowerShell
$env:VITE_API_ADAPTER='mock'; npm run dev

# bash
VITE_API_ADAPTER=mock npm run dev
```

Open `http://localhost:5173`. Demo credentials: `demo@example.com` / `Demo-Pass-2026`. Mock mode sends no email: the emailed code is always `123456` and the CAPTCHA answer is `FIN42`. Valid mock referral code in the enquiry wizard: `AGT-0042` (seeded with 8 enquiries covering every stage).

### 2. Local Frappe mode against `dsaloan.local` (via Vite dev proxy)

Vite proxies `/api/*` to `VITE_DEV_FRAPPE_URL` (`http://127.0.0.1:8001`) while setting `Host: dsaloan.local`. This keeps browser requests same-origin on `http://localhost:5173` so Frappe session cookies (`sid`) are retained without cross-origin configuration.

1. Start your Frappe bench/site listening on `http://127.0.0.1:8001` for `dsaloan.local`.
2. Start the Vite dev server (defaults to `VITE_API_ADAPTER=frappe`):

   ```bash
   cd frontend
   npm run dev
   ```

3. Verify the proxy reaches Frappe:

   ```bash
   curl http://localhost:5173/api/method/ping
   # -> {"message":"pong"}
   ```

See [`docs/backend-contract.md`](./docs/backend-contract.md) for the v1 Frappe endpoint contract (`dsa_loan.dsa_loan_portal.customer_portal.*`).

## Production Builds

- **Customer portal build served from Frappe under `/customer/`** (Frappe keeps its own page at `/portal`, so the portal does not use that path):

  ```bash
  cd frontend
  npm run build:customer
  ```

- **Default root build (`/`)**:

  ```bash
  cd frontend
  npm run build
  ```

- **DSA analytics dashboard build (`/dashboards/`)**:

  ```bash
  cd frontend
  npm run build:frappe
  ```

## Running Frontend Tests

Frontend tests mock `fetch` / browser storage and do not require a database or Frappe server:

```bash
cd frontend
npm ci
npm test
```
