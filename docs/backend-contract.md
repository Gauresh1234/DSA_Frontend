# FinConnect Frontend ↔ Backend API Contract

This document defines the HTTP contract consumed by the customer portal service layer (`frontend/src/services/api.js`), routed through either:
- `frontend/src/services/adapters/expressAdapter.js` (`VITE_API_ADAPTER=express`, default development stand-in against `backend/`)
- `frontend/src/services/adapters/frappeAdapter.js` (`VITE_API_ADAPTER=frappe`, targeting the Frappe v16 `dsa_loan` app)

> Source of truth for what exists in the real Frappe backend (`dsa_loan`): [`docs/backend-integration-map.md`](./backend-integration-map.md). Items marked **EXISTS** are limited strictly to what that document verifies; everything else is marked **PROPOSED**.
>
> Note: `/dashboards` (DSA Analytics) uses `frontend/src/services/frappeDashboardApi.js` and centralized placeholder constants in `frontend/src/config/frappeSchema.js`, separate from the customer portal adapter below.

---

## Global Transport & Cross-Cutting Rules

- **Adapter selection**: Configured with `VITE_API_ADAPTER` (`express` default, `frappe`).
- **Base URL**:
  - Express adapter (`expressAdapter.js`): `VITE_API_BASE_URL` (falls back to `http://localhost:5000/api` only in Vite `DEV` mode; required in production builds).
  - Frappe adapter (`frappeAdapter.js`): `VITE_FRAPPE_SITE_URL` or `window.location.origin` when served from the Frappe site.
- **Credentials & Content-Type**: Requests send cookies (`withCredentials: true` / `credentials: 'include'`) and JSON bodies (`Content-Type: application/json`, `Accept: application/json`).
- **CSRF handling**:
  - Express adapter fetches `GET /csrf-token`, caches it in memory, clears it after session changes (`login`, `logout`, `verify-reset-otp`, `reset-password`), sends `X-CSRF-Token` on mutations, and refreshes + retries **once** on `403`.
  - Frappe adapter reads the `csrf_token` cookie and sends `X-Frappe-CSRF-Token` on non-GET requests (no token endpoint exists in Frappe per integration map §4.4).
- **Missing backend methods (`frappeAdapter`)**: Unsupported customer portal calls reject with `BackendNotAvailableError` naming the missing backend method; `getApiErrorMessage()` surfaces `error.message` directly.

---

## Status Codes & Flags Relied On by the Frontend

| Status / Flag | Where & How Frontend Uses It |
|---|---|
| **`401`** | Returned by `/auth/me` (or expired session on `/auth/reset-password`, `/auth/logout`, `/auth/login`, `/enquiries*`, and Frappe methods). Clears the in-memory `getCurrentCustomer()` cache; redirects protected routes (`/dashboard`, `/enquiries/*`) to `/login?redirect=<internal-path>`; treated as already logged out in `logoutCustomerSession()`. |
| **`403`** | CSRF token mismatch/expiry on Express writes (triggers one automatic `GET /csrf-token` refresh and a single retry) or permission denial in Frappe. |
| **`409`** | Duplicate account on `POST /register`, and rejection of edits/resubmission on non-`draft` enquiries (`PATCH /enquiries/:id`, `POST /enquiries/:id/submit`, enquiry OTP routes). |
| **`429`** | Rate limit exceeded or OTP resend cooldown active. Expects JSON `{ success: false, message }`; `expressAdapter` normalizes missing messages/non-JSON bodies to `"Too many requests, please wait a few minutes."`. |
| **`alreadyVerified: true`** | Returned with `200` by `POST /enquiries/:id/send-otp` when the enquiry mobile number is already verified and unchanged. Signals that no SMS was sent so Step 0/Step 1 does not stall waiting for an unissued OTP. |

---

## Customer Portal API Functions (`frontend/src/services/api.js`)

### 1. Security & Bootstrap

#### `getCsrfToken()`
- **Status**: **PROPOSED** for `/csrf-token` HTTP endpoint; cookie mechanism **EXISTS `[verify]`** in Frappe (`csrf_token` cookie read client-side, no endpoint per map §4.4).
- **Express Request**: `GET /csrf-token`
- **Response `200`**: `{ "success": true, "csrfToken": "string" }`

#### `getCaptcha()`
- **Status**: **PROPOSED** (needs backend work — map §4.3 notes guest endpoints need CAPTCHA).
- **Express Request**: `GET /captcha/generate`
- **Frappe Adapter**: Throws `BackendNotAvailableError` (`dsa_loan guest CAPTCHA endpoint`).
- **Response `200`**: `{ "success": true, "captchaId": "string", "image": "<svg>...</svg>" }`
- **Status codes relied on**: `429`

#### `getSecurityQuestions()`
- **Status**: **PROPOSED** (needs backend work — no security question storage in `dsa_loan`).
- **Express Request**: `GET /security-questions`
- **Frappe Adapter**: Throws `BackendNotAvailableError` (`dsa_loan customer security questions API`).
- **Response `200`**: `{ "success": true, "questions": [{ "id": 1, "question": "string" }] }`
- **Status codes relied on**: `429`

---

### 2. Customer Registration & Email Verification

#### `registerCustomer(data)`
- **Status**: **PROPOSED** (standard Frappe user sign-up exists `[verify]` per map §4.2, but `dsa_loan` has no customer self-service, CAPTCHA, security questions, OTP registration, or `Loan Customer` user link per §1 & §4.1).
- **Frappe Adapter**: Throws `BackendNotAvailableError` (`dsa_loan customer sign-up and Loan Customer user-link method`).
- **Request**:
  ```json
  {
    "firstName": "string",
    "lastName": "string",
    "email": "string",
    "username": "string",
    "phoneNumber": "+91...",
    "password": "string",
    "captchaId": "string",
    "captchaAnswer": "string",
    "securityAnswers": [
      { "questionId": 1, "answer": "string" },
      { "questionId": 2, "answer": "string" },
      { "questionId": 3, "answer": "string" }
    ]
  }
  ```
- **Responses**:
  - `201` / `200`: `{ "success": true, "customerId": 123, "message": "string", "otpExpiresIn": 300, "pendingRegistration"?: true }`
  - `400`: `{ "success": false, "message": "string", "errors"?: [{ "field": "string", "message": "string" }] }`
  - `403`, `409` (duplicate account), `429`, `502` (`{ "success": false, "customerId": 123, "message": "string" }`)

#### `verifyRegistrationOtp(data)`
- **Status**: **PROPOSED** (needs backend work — no OTP API in `dsa_loan`).
- **Frappe Adapter**: Throws `BackendNotAvailableError` (`dsa_loan registration OTP verification method`).
- **Request**: `{ "customerId": 123, "otp": "123456" }`
- **Response `200`**: `{ "success": true, "message": "string" }`
- **Status codes relied on**: `400`, `403`, `429`

#### `resendRegistrationOtp(data)`
- **Status**: **PROPOSED** (needs backend work — no OTP API in `dsa_loan`).
- **Frappe Adapter**: Throws `BackendNotAvailableError` (`dsa_loan registration OTP resend method`).
- **Request**: `{ "customerId": 123, "email": "string" }`
- **Response `200`**: `{ "success": true, "message": "string" }`
- **Status codes relied on**: `400`, `403`, `429`, `502`

---

### 3. Authentication & Password Reset

#### `loginCustomer(data)`
- **Status**: **EXISTS `[verify]`** for Frappe `POST /api/method/login` (`frappeAdapter.js`, map §4.2); **PROPOSED** for customer-role session & `Loan Customer` profile payload (`expressAdapter.js` `POST /auth/login`, map §4.1).
- **Frappe Request**: `POST /api/method/login` with `{ "usr": "string", "pwd": "string" }` + `X-Frappe-CSRF-Token` cookie header -> `200 { "message": "Logged In", "full_name": "string" }` (mapped to `{ success: true, message, customer }`).
- **Express Request**: `POST /auth/login` with `{ "identifier": "string", "password": "string" }` -> `200 { "success": true, "message": "string", "customer": { "id", "firstName", "lastName", "email", "username", "status" } }`.
- **Status codes relied on**: `400`, `401`, `403`, `429`

#### `getCurrentCustomer({ forceRefresh })`
- **Status**: **EXISTS `[verify]`** for Frappe `GET /api/method/frappe.auth.get_logged_user` (`frappeAdapter.js`, map §4.2); **PROPOSED** for returning linked `Loan Customer` profile details (`expressAdapter.js` `GET /auth/me`, map §4.1).
- **Frappe Request**: `GET /api/method/frappe.auth.get_logged_user` -> `200 { "message": "user@example.com" | "Guest" }` (mapped to `{ success: true, customer }` or `{ success: false, customer: null }`).
- **Express Request**: `GET /auth/me` -> `200 { "success": true, "customer": { "id", "firstName", "lastName", "email", "username", "phoneNumber", "status" } }`.
- **Status codes relied on**: `401`, `403`, `429` (any `401` clears in-memory session cache)

#### `logoutCustomer()`
- **Status**: **EXISTS `[verify]`** for Frappe `POST /api/method/logout` (`frappeAdapter.js`, map §4.2); **PROPOSED** for Express `POST /auth/logout` (`expressAdapter.js`).
- **Request**: `POST /api/method/logout` (Frappe) or `POST /auth/logout` (Express) with `{}` and CSRF header.
- **Response `200`**: `{ "success": true, "message": "string" }` (clears CSRF cache and in-memory customer cache).
- **Status codes relied on**: `401` (treated as already logged out), `403`, `429`

#### `requestPasswordReset(data)`
- **Status**: **PROPOSED** (map §4.2: Frappe reset password is an email link `[verify]`, not the 6-digit OTP code flow used by the frontend).
- **Frappe Adapter**: Throws `BackendNotAvailableError` (`dsa_loan 6-digit password reset OTP method`).
- **Express Request**: `POST /auth/forgot-password` `{ "email": "string" }` -> `200 { "success": true, "message": "string" }`
- **Status codes relied on**: `400`, `403`, `429`

#### `verifyPasswordResetOtp(data)`
- **Status**: **PROPOSED** (needs backend work — no reset OTP flow in `dsa_loan`).
- **Frappe Adapter**: Throws `BackendNotAvailableError` (`dsa_loan password reset OTP verification method`).
- **Express Request**: `POST /auth/verify-reset-otp` `{ "email": "string", "otp": "123456" }` -> `200 { "success": true, "message": "string" }` (clears cached CSRF token on session change).
- **Status codes relied on**: `400`, `403`, `429`

#### `resetPassword(data)`
- **Status**: **PROPOSED** (needs backend work — no OTP-grant password reset in `dsa_loan`).
- **Frappe Adapter**: Throws `BackendNotAvailableError` (`dsa_loan session-grant password reset method`).
- **Express Request**: `POST /auth/reset-password` `{ "newPassword": "string" }` -> `200 { "success": true, "message": "string" }` (clears cached CSRF token and customer cache).
- **Status codes relied on**: `400`, `401`, `403`, `429`

---

### 4. Loan Enquiries (`PROPOSED` — No Customer Portal APIs in `dsa_loan` Today)

> Integration map §1 & §7: `dsa_loan` currently has no customer enquiry APIs (`CRM Lead` / `Loan Application` / `Document Checklist Item` are staff-facing). All functions below are **PROPOSED** and throw `BackendNotAvailableError` under `frappeAdapter.js`.

#### Shared Enquiry Shape (Expected by Views)
- **Summary (`getEnquiries`)**: `{ id, enquiryCode, product, status, currentStep, formData, createdAt, updatedAt }`
- **Detail (`getEnquiry`, mutations)**: includes `documents: [{ name, type, size, dataUrl }]`, `replies: [{ message, at, sender }]`, `history: [{ action?, detail?, at }]`.
- **`formData` keys preserved**: `product`, `amount`, `tenure`, `city`, `mobile`, `referral`, `firstName`, `lastName`, `email`, `documents` *(stores PAN string; do not rename)*, `employment`, `employer`, `income`, `propertyName`, `propertyValue`, `coApplicant`, `lender`, `consent`, `confirmed`, `phoneVerified`.

#### `getEnquiries()` — **PROPOSED**
- **Express Request**: `GET /enquiries` -> `200 { "success": true, "enquiries": [ ... ] }`
- **Frappe Missing Method**: `dsa_loan customer enquiry list method` (map §7.2).
- **Status codes relied on**: `401`, `404`, `429`

#### `getEnquiry(id)` — **PROPOSED**
- **Express Request**: `GET /enquiries/:id` -> `200 { "success": true, "enquiry": { ... } }`
- **Frappe Missing Method**: `dsa_loan customer enquiry detail method`.
- **Status codes relied on**: `401`, `404`, `429`

#### `createEnquiry(data)` — **PROPOSED**
- **Express Request**: `POST /enquiries` `{ "formData": { ... }, "currentStep": 0, "documents"?: [ ... ] }` -> `201/200 { "success": true, "enquiry": { ... } }`
- **Frappe Missing Method**: `dsa_loan guest/customer CRM Lead creation method` (map §2 & §7.1).
- **Status codes relied on**: `400`, `401`, `403`, `429`

#### `saveEnquiry(id, data)` — **PROPOSED**
- **Express Request**: `PATCH /enquiries/:id` `{ "formData": { ... }, "currentStep": 0, "documents"?: [ ... ] }` -> `200 { "success": true, "enquiry": { ... } }`
- **Frappe Missing Method**: `dsa_loan customer enquiry update method`.
- **Status codes relied on**: `400`, `401`, `403`, `404`, `409`, `429`

#### `submitEnquiry(id)` — **PROPOSED**
- **Express Request**: `POST /enquiries/:id/submit` `{}` -> `200 { "success": true, "enquiry": { ...status: "submitted", currentStep: 10 } }`
- **Frappe Missing Method**: `dsa_loan customer enquiry submit method`.
- **Status codes relied on**: `400`, `401`, `403`, `404`, `409`, `429`

#### `addEnquiryDocuments(id, documents)` — **PROPOSED**
- **Express Request**: `POST /enquiries/:id/documents` `{ "documents": [{ "name", "type", "size", "dataUrl" }] }` -> `200 { "success": true, "enquiry": { ... } }`
- **Frappe Missing Method**: `dsa_loan Document Checklist Item upload method` (map §3 & §7.3).
- **Status codes relied on**: `400`, `401`, `403`, `404`, `429`

#### `addEnquiryReply(id, message)` — **PROPOSED**
- **Express Request**: `POST /enquiries/:id/replies` `{ "message": "string" }` -> `200 { "success": true, "enquiry": { ... } }`
- **Frappe Missing Method**: `dsa_loan customer message method` (`Lender Query` DocType was removed in `dsa_loan`, map §5 & §6).
- **Status codes relied on**: `400`, `401`, `403`, `404`, `429`

#### `sendEnquiryMobileOtp(id)` — **PROPOSED**
- **Express Request**: `POST /enquiries/:id/send-otp` `{}` -> `200 { "success": true, "message": "string", "alreadyVerified"?: boolean }`
- **Frappe Missing Method**: `dsa_loan mobile OTP send method` (no OTP/Fast2SMS concept in `dsa_loan`, map §3 & §4.2).
- **Status codes relied on**: `400`, `401`, `403`, `404`, `409`, `429`, `503`

#### `verifyEnquiryMobileOtp(id, otp)` — **PROPOSED**
- **Express Request**: `POST /enquiries/:id/verify-otp` `{ "otp": "123456" }` -> `200 { "success": true, "message": "string", "enquiry": { ... } }`
- **Frappe Missing Method**: `dsa_loan mobile OTP verify method`.
- **Status codes relied on**: `400`, `401`, `403`, `404`, `409`, `429`, `503`

#### `resendEnquiryMobileOtp(id)` — **PROPOSED**
- **Express Request**: `POST /enquiries/:id/resend-otp` `{}` -> `200 { "success": true, "message": "string" }`
- **Frappe Missing Method**: `dsa_loan mobile OTP resend method`.
- **Status codes relied on**: `400`, `401`, `403`, `404`, `409`, `429`, `503`

---

## Handoff for the Backend Developer

Before connecting a production backend (either implementing the new Frappe `dsa_loan` customer methods or hard-wiring any stand-in), ensure the following behaviors relied on by the frontend are implemented:

### Phase 1 Required Backend Behaviors

1. **Dedicated documents upload endpoint (`addEnquiryDocuments` / `POST /enquiries/:id/documents`)**:
   - Customers must still be able to upload supporting documents after submission (`status !== 'draft'`).
   - Validate allowed MIME types server-side (`application/pdf`, `image/png`, `image/jpeg`, `image/webp`), enforce max file count and the **5 MB cumulative upload cap** on the server, and append each addition to `enquiry.history`.
   - In Frappe (`dsa_loan`), note integration map §3 & §7.3: uploads map to `Document Checklist Item.document_file`, which requires the `Document Checklist` to exist on the `Loan Application` (or a lead-level attachment flow decided by the team).

2. **`409` lock on submitted enquiries**:
   - Once `status !== 'draft'`, reject any changes to `formData`, `product`, or `currentStep` (`PATCH /enquiries/:id`) and duplicate `submit` requests (`POST /enquiries/:id/submit`) with **HTTP `409 Conflict`** and a clear message, leaving stored fields untouched.
   - Open decision in integration map §8.5: Express locks submitted enquiries while `dsa_loan` currently has no customer lock rule; confirm product behavior before enforcing in Frappe.

3. **Server-controlled `phoneVerified` & OTP cooldown state**:
   - Never trust client-supplied `formData.phoneVerified`: force `phoneVerified = false` on enquiry creation, reset `phoneVerified = false` whenever the mobile number changes, and set `phoneVerified = true` only after server-side OTP verification succeeds.
   - When the mobile number changes during a draft update, clear `verificationOtpSentAt` (and any OTP hash/expiry tied to the previous number) so the user can immediately request an OTP for the corrected number instead of hitting a false 60-second cooldown (keep the 60-second cooldown for the same number).
   - If `POST /enquiries/:id/send-otp` is called when the current number is already verified, send no SMS and return `200 { success: true, alreadyVerified: true, message }`.
   - Note map §3 & §8: `dsa_loan` currently has no OTP/Fast2SMS flow and instead defines `preferred_contact_method` and `preferred_contact_time` on `CRM Lead`; decide whether mobile OTP will be added or replaced.

4. **JSON `429` responses with a `message` & rate-limiter hardening**:
   - All rate-limited responses (general API limit plus strict per-route limits on login, registration, forgot-password, reset-password, and every OTP send/verify/resend endpoint) must return JSON `{ success: false, message }` on **HTTP `429`** so the UI never displays raw text/HTML errors.
   - Configure login rate limiting with `skipSuccessfulRequests: true` (keeping OTP send/verify/resend limiters counting every request) and support `TRUST_PROXY` when deployed behind a reverse proxy.

### Additional Alignment Needed (From Integration Map & Phase 2 Frontend Rules)

- **Password strength validation**: Mirror `frontend/src/services/passwordValidation.js` in registration and password-reset validators (`12–128` characters, at least 3 of uppercase/lowercase/number/symbol, rejecting repeated single characters like `aaaaaaaaaaaa`, 4+ identical consecutive characters, and simple repeating patterns like `abababababab` / `Ab1!Ab1!Ab1!`). Do not enforce this on login so existing accounts remain usable.
- **Frappe `dsa_loan` gaps awaiting team decisions** (see `docs/backend-integration-map.md` §7 & §8): customer user ↔ `Loan Customer` link, own-records permissions, CRM Lead vs Loan Application product/field/status mapping, `Lender Query` replacement for replies, and `/dashboards` roles/DocTypes/charts (currently isolated in `frontend/src/config/frappeSchema.js`).
