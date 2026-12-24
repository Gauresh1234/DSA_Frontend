# FinConnect Customer Portal API Contract (Version 1)

This document defines the HTTP contract implemented by `frontend/src/services/api.js` through:
- `frontend/src/services/adapters/frappeAdapter.js` (`VITE_API_ADAPTER=frappe`, default) — targets Frappe v16 + `dsa_loan`.
- `frontend/src/services/adapters/mockAdapter.js` (`VITE_API_ADAPTER=mock`) — in-memory demo adapter implementing the exact same shapes and validation rules (zero browser storage).

> Source documents: [`docs/customer-api-proposal.md`](./customer-api-proposal.md) and [`docs/backend-integration-map.md`](./backend-integration-map.md).
>
> Note: `/dashboards` (DSA analytics) uses `frontend/src/services/frappeDashboardApi.js` and `frontend/src/config/frappeSchema.js`, separate from this customer portal contract.

---

## Global Transport, Auth, and CSRF Rules

- **Adapter selection**: `VITE_API_ADAPTER` accepts `frappe` (default) or `mock`.
- **Site URL**: Same-origin requests (`window.location.origin`) by default so the Vite `/api` dev proxy (`VITE_DEV_FRAPPE_URL` -> `Host: VITE_DEV_FRAPPE_SITE`) or Frappe `/customer/` hosting keeps cookies first-party. Optional `VITE_FRAPPE_SITE_URL` overrides the origin.
- **Credentials & encoding**: `credentials: 'include'`, `Accept: application/json`, and `Content-Type: application/json` whenever a request body is sent.
- **Frappe response envelope**: Standard Frappe responses wrap return values inside `{ "message": ... }`. `frappeAdapter.js` unwraps `payload.message`.
- **In-memory CSRF token**: Verified against `dsaloan.local`, Frappe does not set a JavaScript-readable `csrf_token` cookie on `HttpOnly` / same-site responses. Instead, `customer_portal.me` returns `{ csrf_token }` inside `message`. `frappeAdapter.js` holds it in module memory only:
  - Guest POSTs (registration, password reset, `/api/method/login`) omit `X-Frappe-CSRF-Token`.
  - Authenticated POSTs (`create_enquiry`, `/api/method/logout`) attach `X-Frappe-CSRF-Token` from memory.
  - On a `403` response to an authenticated POST, `frappeAdapter.js` calls `getCurrentCustomer({ forceRefresh: true })` to fetch a fresh token via `me` and retries the POST **once**.

---

## Error Normalization & Status Codes

| Status / Case | Origin | Frontend Normalization (`error.response`) |
|---|---|---|
| **`401`** | Invalid credentials (`"Invalid login credentials"`) or unauthenticated `me` / portal call | Clears CSRF token and session cache. Protected routes redirect to `/login?redirect=<internal-path>`. Treated as already logged out in `logoutCustomerSession()`. |
| **`403`** | CSRF mismatch or missing Customer Portal permission | First authenticated `POST` `403` refreshes `me` and retries once. Subsequent `403` (or `403` on `me`) clears token/cache. During `loginCustomer()`, `403` on `me` triggers a best-effort `POST /api/method/logout` and returns `{ success: false, message: "This account does not have customer portal access." }`. |
| **`417`** (validation / rule) | Business rule error (unknown referral code, 5-open-enquiry cap, field validation) | Parses JSON `_server_messages`, strips HTML tags (`<b>`, `<br>`, entities), and exposes clean plain text on `error.response.data.message`. |
| **`417`** (missing method) | Frappe returns `"Failed to get method for command ..."` | Wrapped as `BackendNotAvailableError` (`error.code = 'BACKEND_NOT_AVAILABLE'`). Views render `error.message` via `getApiErrorMessage()`. |
| **`429`** | Rate limit reached | Normalized to server message or `"Too many requests, please wait a few minutes."`. |
| **`502`** (client check) | `200 OK` HTML / non-JSON body or unexpected `message` shape | Fails closed with `"Unexpected response from the server. Check the Frappe site URL."`; never caches as an active session. |

---

## Function -> Frappe Method Reference

Method paths below use prefix `/api/method/dsa_loan.dsa_loan_portal.customer_portal.` unless noted as built-in Frappe.

### 1. Sign-up with an emailed 6-digit code

All are guest calls under `/api/method/dsa_loan.dsa_loan_portal.customer_portal.`, sent without a CSRF token. All are **planned**: none exists in `dsa_loan` yet, so each throws `BackendNotAvailableError` until added. Every response is `{ "message": { "success": true, ... } }`.

| Function | Method | Request | Response fields besides `success` |
|---|---|---|---|
| `getSecurityQuestions()` | `GET security_questions` | none | `questions: [{ id, question }]` |
| `getCaptcha()` | `GET captcha` | none | `captchaId`, `image` (data URI or SVG) |
| `registerCustomer(data)` | `POST register` | `firstName`, `lastName`, `email`, `username`, `phoneNumber` (E.164), `password`, `captchaId`, `captchaAnswer`, `securityAnswers: [{ questionId, answer }]` (three) | `customerId` (positive integer), `message` |
| `verifyRegistrationOtp(data)` | `POST verify_registration_otp` | `customerId`, `otp` | `message` |
| `resendRegistrationOtp(data)` | `POST resend_registration_otp` | `customerId`, `email` | `message` |

The backend emails the code. Codes expire after 5 minutes. The account cannot log in until the code is verified. Errors shown by the screens: a CAPTCHA message containing "captcha" (400) and a duplicate account message containing "already registered" (400 or 409).

### 2. `getCurrentCustomer({ forceRefresh } = {})`
- **Endpoint**: `GET /api/method/dsa_loan.dsa_loan_portal.customer_portal.me`
- **Status**: Planned `customer_portal` method (verified built-in `frappe.auth.get_logged_user` is fallback only on staff tools, not used by customer portal v1).
- **Response (`200`)**:
  ```json
  {
    "message": {
      "email": "asha@example.com",
      "first_name": "Asha",
      "last_name": "Verma",
      "mobile": "9876543210",
      "csrf_token": "..."
    }
  }
  ```
- **Frontend mapping**: Stores `csrf_token` in memory, caches in memory, and returns:
  `{ success: true, customer: { id: email, email, firstName, lastName, mobile } }`.
- **Fail-closed behavior**: Guest email, missing `email`, non-object `message`, HTML `200`, `401`, or `403` clears cache/token and returns `{ success: false, customer: null }` without caching.

### 3. `loginCustomer({ identifier, password })`
- **Endpoints**:
  1. `POST /api/method/login` (`{ "usr": identifier, "pwd": password }`, `skipCsrf: true`) — **EXISTS** in Frappe.
  2. `GET /api/method/dsa_loan.dsa_loan_portal.customer_portal.me` (`forceRefresh: true`).
- **Behavior**:
  - `POST /api/method/login` must return `200` with a non-empty string `message` (`401` returns `"Invalid login credentials"`).
  - Then fetches `me` to load customer profile + CSRF token.
  - If `me` fails with `401`/`403` or returns no customer (e.g., staff user without portal customer role), runs best-effort `POST /api/method/logout` (`skipCsrf: true`) so no partial session lingers, clears local state, and returns `{ success: false, message: "This account does not have customer portal access." }`.

### 4. `logoutCustomer()`
- **Endpoint**: `POST /api/method/logout` (`{}`) — **EXISTS** in Frappe.
- **CSRF**: Sends `X-Frappe-CSRF-Token` from memory if present.
- **Behavior**: Always clears in-memory CSRF token and `me` cache in a `finally` block. `logoutCustomerSession()` treats `401` as already logged out, clears legacy browser storage keys, and routes to `/login`.

### 5. Password reset with an emailed 6-digit code

Guest calls under `/api/method/dsa_loan.dsa_loan_portal.customer_portal.`, all **planned**. Frappe's built-in reset (which mails a link) is not used.

| Function | Method | Request |
|---|---|---|
| `requestPasswordReset(data)` | `POST request_password_reset` | `email` |
| `verifyPasswordResetOtp(data)` | `POST verify_password_reset_otp` | `email`, `otp` |
| `resetPassword(data)` | `POST reset_password` | `newPassword` |

Each returns `{ "message": { "success": true, "message": "..." } }`. A verified code must give the browser a short-lived reset grant (cookie) that `reset_password` checks; without it, answer `401`. A wrong or expired code is `400`. The request step gives the same answer whether or not the account exists.

### 6. `createEnquiry(payload)`
- **Endpoint**: `POST /api/method/dsa_loan.dsa_loan_portal.customer_portal.create_enquiry`
- **Status**: Planned `customer_portal` method.
- **CSRF**: Sends `X-Frappe-CSRF-Token` (retries once on `403` after refreshing `me`).
- **Request**:
  ```json
  {
    "loan_type": "Home Loan",
    "loan_purpose": "Purchase - Ready Property",
    "amount": 5000000,
    "tenure_months": 240,
    "city": "Pune",
    "state": "Maharashtra",
    "income_profile": "Salaried",
    "preferred_contact_method": "Phone",
    "preferred_contact_time": "Morning (9 am - 12 pm)",
    "referral_code": "AGT-0042",
    "consent": {
      "accepted": true,
      "version": "2026-12"
    }
  }
  ```
  - Optional keys (`preferred_contact_method`, `preferred_contact_time`, `referral_code`) are omitted when blank.
  - `preferred_branch`, customer identity fields, and `status` are never sent by the frontend.
  - Valid catalog values are defined in `frontend/src/config/loanCatalog.js`.
- **Response (`200`)**: `{ "message": { "id": "CRM-LEAD-2026-00012", "reference": "CRM-LEAD-2026-00012", "stage": "received", "created": "YYYY-MM-DD HH:mm:ss" } }`.
- **Server-enforced errors**: Unknown `referral_code` or exceeding the server's open-enquiry limit returns `417` with `_server_messages`; the frontend does not count open enquiries client-side and renders the server message verbatim.

### 7. `getEnquiries()`
- **Endpoint**: `GET /api/method/dsa_loan.dsa_loan_portal.customer_portal.my_enquiries`
- **Status**: Planned `customer_portal` method.
- **Response (`200`)**: `{ "message": { "items": [ ... ] } }` -> returns `{ items }`.
- **Item fields**:
  - `id`, `reference`, `loan_type`, `loan_purpose`, `amount` (INR integer/number), `tenure_months` (`12..360`), `city`, `state?`, `income_profile?`, `stage` (`received`, `in_review`, `documents`, `with_lender`, `sanctioned`, `disbursed`, `closed`, `not_proceeding`), `stage_label`, `action_needed` (`boolean`), `application_id` (`string | null`), `created`, `updated`.

### 8. `getEnquiry(id)`
- **Endpoint**: `GET /api/method/dsa_loan.dsa_loan_portal.customer_portal.get_enquiry?id=<id>`
- **Status**: Planned `customer_portal` method.
- **Response (`200`)**: `{ "message": { ...single item matching shape above... } }` -> returns unwrapped enquiry object. Read-only in customer portal v1.

### 9. Profile page: `updateProfile(data)`, `requestEmailChange(data)`, `verifyEmailChange(data)`

Signed-in `POST` calls with the CSRF token, all **planned**: until they exist, saving shows "not available in the current backend adapter".

| Function | Method | Request | Response (`message`) |
|---|---|---|---|
| `updateProfile(data)` | `update_profile` | `first_name`, `last_name`, `mobile` (E.164, for example `+919876543210`) | Same fields as `me` |
| `requestEmailChange(data)` | `request_email_change` | `email` (the new address) | `{ "success": true, "message": "..." }` |
| `verifyEmailChange(data)` | `verify_email_change` | `email`, `otp` | Same fields as `me`, with the new email |

- The server must take the customer from the session, never from the request, and check the values again.
- `request_email_change` mails a 6-digit code to the **new** address. The email changes only after `verify_email_change` accepts that code; a wrong or expired code is `400`.
- The email is the Frappe `User` name. `verify_email_change` must keep the session signed in and move the customer's enquiries to the new email. If that needs a new CSRF token, return it as `csrf_token`.
