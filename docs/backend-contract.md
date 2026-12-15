# FinConnect Frontend ↔ Customer Backend API Contract

This document defines the HTTP contract that `frontend/src/services/api.js` expects from the FinConnect customer backend (`/api/*`).

> Note: `/dashboards` (DSA Analytics) talks directly to Frappe via `frontend/src/services/frappeDashboardApi.js` and does not use this API.

---

## Global Transport & Cross-Cutting Rules

- **Base URL**: Configured via `VITE_API_BASE_URL` (with `http://localhost:5000/api` fallback in Vite `DEV` mode only; required in production builds). Trailing slashes are stripped. All endpoint paths below are relative to this base URL.
- **Credentials**: Every request sends cookies (`withCredentials: true`) for server-managed sessions (`finconnect.sid` or equivalent HTTP-only cookie).
- **Content-Type**: `application/json`.
- **CSRF protection**:
  - For every non-safe request (`POST`, `PATCH`, `PUT`, `DELETE`), the frontend fetches `GET /csrf-token` once, caches the token in memory, and sends it in the `X-CSRF-Token` request header.
  - The cached token is cleared after `login`, `logout`, `verify-reset-otp`, and `reset-password` because those transitions change or destroy the session.
  - On a **`403`** response to a non-safe request, the frontend refreshes `GET /csrf-token` (`forceRefresh: true`) and retries the original request **once only**.
- **Rate limiting (`429`)**:
  - The frontend expects JSON `{ success: false, message }` on `429`. If a `429` body is missing `message` or is non-JSON, the Axios interceptor normalizes it to `"Too many requests, please wait a few minutes."` (`TOO_MANY_REQUESTS_MESSAGE`).
- **Authentication expiry (`401`)**:
  - Any `401` response clears the in-memory `getCurrentCustomer()` cache.
  - Protected routes (`/dashboard`, `/enquiries/new`, `/enquiries/:id`) redirect to `/login?redirect=<internal-path>`.
  - `logoutCustomerSession()` treats `401` on `POST /auth/logout` as already logged out.

---

## Status Codes Relied On by the Frontend

| Status | Where & How Frontend Uses It |
|---|---|
| **`401`** | Returned by `/auth/me`, `/auth/reset-password`, `/auth/logout`, `/auth/login`, `/enquiries*`. Clears cached customer session; redirects protected views to `/login?redirect=...`; treated as logged out during logout; shows invalid credentials on login without clearing login errors. |
| **`403`** | CSRF validation failure on non-safe HTTP methods. Triggers one automatic refresh of `GET /csrf-token` and a single replay of the failed request. Also handled gracefully if retries still fail. |
| **`409`** | Returned on duplicate active accounts during `POST /register`, and when modifying/submitting a non-`draft` enquiry (`PATCH /enquiries/:id`, `POST /enquiries/:id/submit`, OTP enquiry endpoints). Prevents silent mutation of locked submissions. |
| **`429`** | Returned on rate-limited or OTP-cooldown requests. Normalized to `"Too many requests, please wait a few minutes."` when `data.message` is absent, and surfaced in UI error banners. |
| **`200` + `alreadyVerified: true`** | Returned by `POST /enquiries/:id/send-otp` when the enquiry's mobile number is already verified and unchanged. Signals that no SMS was dispatched so the wizard does not claim a code was sent or wait on a dead-end OTP input. |

---

## Endpoints Called by `frontend/src/services/api.js`

### 1. Security & Bootstrap

#### `GET /csrf-token` (`getCsrfToken`)
- **Purpose**: Issues/returns the CSRF token bound to the current HTTP session. Exempt from CSRF header requirement.
- **Response `200`**:
  ```json
  { "success": true, "csrfToken": "string" }
  ```

#### `GET /captcha/generate` (`getCaptcha`)
- **Purpose**: Fetches a new CAPTCHA SVG challenge for customer sign-up.
- **Response `200`**:
  ```json
  { "success": true, "captchaId": "uuid-string", "image": "<svg>...</svg>" }
  ```

#### `GET /security-questions` (`getSecurityQuestions`)
- **Purpose**: Loads the selectable security questions for registration step 3.
- **Response `200`**:
  ```json
  {
    "success": true,
    "questions": [{ "id": 1, "question": "string" }]
  }
  ```

---

### 2. Customer Registration & Email Verification

#### `POST /register` (`registerCustomer`)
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
  - `201` (or `200` with `pendingRegistration: true`): `{ "success": true, "customerId": 123, "message": "string", "otpExpiresIn": 300 }`
  - `400`: Validation or CAPTCHA error `{ "success": false, "message": "string", "errors": [{ "field": "string", "message": "string" }] }`
  - `403`: CSRF error (auto-retried once)
  - `409`: Duplicate email / username / phone number `{ "success": false, "message": "string" }`
  - `429`: Strict registration rate limit exceeded `{ "success": false, "message": "string" }`
  - `502`: Account saved, verification email failed `{ "success": false, "customerId": 123, "message": "string" }`

#### `POST /otp/verify` (`verifyRegistrationOtp`)
- **Request**: `{ "customerId": 123, "otp": "123456" }`
- **Responses**:
  - `200`: `{ "success": true, "message": "string" }`
  - `400`: Invalid/expired OTP `{ "success": false, "message": "string" }`
  - `403` / `429`

#### `POST /otp/resend-registration` (`resendRegistrationOtp`)
- **Request**: `{ "customerId": 123, "email": "string" }`
- **Responses**:
  - `200`: `{ "success": true, "message": "string" }`
  - `400` / `403` / `429` / `502`

---

### 3. Authentication & Password Reset

#### `POST /auth/login` (`loginCustomer`)
- **Request**: `{ "identifier": "email-or-username", "password": "string" }`
- **Responses**:
  - `200`: `{ "success": true, "message": "string", "customer": { "id": 1, "firstName": "string", "lastName": "string", "email": "string", "username": "string", "status": "active" } }`
  - `400` / `401`: Invalid credentials `{ "success": false, "message": "string" }`
  - `403` / `429`: Strict login rate limit exceeded

#### `GET /auth/me` (`getCurrentCustomer`)
- **Purpose**: Session check used by route guards and dashboard bootstrap (cached in memory on the frontend until logout or `401`).
- **Responses**:
  - `200`: `{ "success": true, "customer": { "id": 1, "firstName": "string", "lastName": "string", "email": "string", "username": "string", "phoneNumber": "string", "status": "active" } }`
  - `401`: `{ "success": false, "message": "string" }`
  - `429`

#### `POST /auth/logout` (`logoutCustomer`)
- **Request**: `{}`
- **Responses**:
  - `200`: `{ "success": true, "message": "string" }`
  - `401`: Treated as already logged out
  - `403` / `429`

#### `POST /auth/forgot-password` (`requestPasswordReset`)
- **Request**: `{ "email": "string" }`
- **Responses**:
  - `200`: `{ "success": true, "message": "string" }` (anti-enumeration generic message expected)
  - `400` / `403` / `429`

#### `POST /auth/verify-reset-otp` (`verifyPasswordResetOtp`)
- **Request**: `{ "email": "string", "otp": "123456" }`
- **Responses**:
  - `200`: `{ "success": true, "message": "string" }` (establishes reset grant in session; frontend clears CSRF cache afterward)
  - `400` / `403` / `429`

#### `POST /auth/reset-password` (`resetPassword`)
- **Request**: `{ "newPassword": "string" }`
- **Responses**:
  - `200`: `{ "success": true, "message": "string" }` (clears reset grant / session; frontend clears CSRF and session caches afterward)
  - `400` (password validation failure) / `401` (missing or expired reset grant) / `403` / `429`

---

### 4. Loan Enquiries

#### Shared Enquiry Shape
- **Summary item** (`GET /enquiries`):
  `{ id, enquiryCode, product, status, currentStep, formData, createdAt, updatedAt }`
- **Full record** (`GET/POST/PATCH /enquiries`, `/submit`, `/documents`, `/replies`):
  Includes `{ ...summaryFields, documents, replies, history }`, omitting internal OTP secrets/hashes.
  - `documents`: `[{ name: string, type: string, size: number, dataUrl: string }]`
  - `replies`: `[{ message: string, at: isoString, sender: 'customer' | string }]`
  - `history`: `[{ action?: string, detail?: string, at: isoString }]`
  - `formData`: preserves existing keys: `product`, `amount`, `tenure`, `city`, `mobile`, `referral`, `firstName`, `lastName`, `email`, `documents` *(stores the PAN string — keep key unchanged)*, `employment`, `employer`, `income`, `propertyName`, `propertyValue`, `coApplicant`, `lender`, `consent`, `confirmed`, `phoneVerified`.
  - Valid `status` values rendered in customer portal: `'draft' | 'submitted' | 'documents_verified' | 'with_lender' | 'sanctioned' | 'disbursed'`.

#### `GET /enquiries` (`getEnquiries`)
- **Response `200`**: `{ "success": true, "enquiries": [ ... ] }`
- **Errors**: `401`, `404`, `429`

#### `POST /enquiries` (`createEnquiry`)
- **Request**: `{ "formData": { ... }, "currentStep": 0, "documents"?: [ ... ] }`
- **Response `201` / `200`**: `{ "success": true, "enquiry": { ... } }` (backend sets `enquiryCode`, e.g. `FC-...`, and forces `formData.phoneVerified = false`)
- **Errors**: `400`, `401`, `403`, `429`

#### `GET /enquiries/:id` (`getEnquiry`)
- **Response `200`**: `{ "success": true, "enquiry": { ... } }` (includes `documents`, `replies`, `history`)
- **Errors**: `401`, `404`, `429`

#### `PATCH /enquiries/:id` (`saveEnquiry`)
- **Request**: `{ "formData": { ... }, "currentStep": 0, "documents"?: [ ... ] }` (frontend omits `documents` unless attachments changed)
- **Responses**:
  - `200`: `{ "success": true, "enquiry": { ... } }`
  - `400`: Invalid document type/count/total size
  - `401` / `403` / `404`
  - `409`: Enquiry status is no longer `draft` (`{ "success": false, "message": "Submitted enquiries cannot be edited." }`)
  - `429`

#### `POST /enquiries/:id/submit` (`submitEnquiry`)
- **Request**: `{}`
- **Responses**:
  - `200`: `{ "success": true, "enquiry": { ...status: "submitted", currentStep: 10 } }`
  - `400`: Mobile not verified or declaration not confirmed
  - `401` / `403` / `404`
  - `409`: Already submitted (`status !== 'draft'`)
  - `429`

#### `POST /enquiries/:id/documents` (`addEnquiryDocuments`)
- **Purpose**: Appends supporting documents after submission (from `EnquiryDetailsView`) as well as before submission if needed.
- **Request**: `{ "documents": [{ "name": "string", "type": "application/pdf|image/png|image/jpeg|image/webp", "size": 1234, "dataUrl": "data:..." }] }`
- **Responses**:
  - `200`: `{ "success": true, "enquiry": { ... } }` (backend enforces allowed MIME types, max file count, and 5 MB total limit server-side, and records each addition in `history`)
  - `400` / `401` / `403` / `404` / `429`

#### `POST /enquiries/:id/replies` (`addEnquiryReply`)
- **Request**: `{ "message": "string" }`
- **Responses**:
  - `200`: `{ "success": true, "enquiry": { ... } }` (appends customer reply to `enquiry.replies` and records update)
  - `400` / `401` / `403` / `404` / `429`

#### `POST /enquiries/:id/send-otp` (`sendEnquiryMobileOtp`)
- **Request**: `{}`
- **Responses**:
  - `200` (OTP sent): `{ "success": true, "message": "string" }` (optional `alreadyVerified: false`)
  - `200` (already verified & unchanged): `{ "success": true, "alreadyVerified": true, "message": "string" }` (no SMS sent)
  - `400` / `401` / `403` / `404` / `409` / `429` (cooldown/rate limit) / `503` (SMS gateway error)

#### `POST /enquiries/:id/verify-otp` (`verifyEnquiryMobileOtp`)
- **Request**: `{ "otp": "123456" }`
- **Responses**:
  - `200`: `{ "success": true, "message": "string", "enquiry": { ... } }` (`enquiry.formData.phoneVerified === true`)
  - `400` / `401` / `403` / `404` / `409` / `429` / `503`

#### `POST /enquiries/:id/resend-otp` (`resendEnquiryMobileOtp`)
- **Request**: `{}`
- **Responses**:
  - `200`: `{ "success": true, "message": "string" }`
  - `400` / `401` / `403` / `404` / `409` / `429` / `503`

---

## Handoff for the Backend Developer

The items below were scoped out of frontend edits and need to be implemented or verified on the backend before production cutover:

### 1. Skipped Leftovers & Phase 2 Backend Work

1. **Item A1 — Reset OTP cooldown when mobile number changes**:
   - In `PATCH /api/enquiries/:id` (`updateEnquiry`), whenever `formData.mobile` changes from the previously saved number, clear `verificationOtpSentAt` along with any stored OTP code/hash, `verificationOtpExpiresAt`, and `formData.phoneVerified`.
   - Keep the 60-second resend cooldown when the mobile number is unchanged, and keep the per-IP rate limiter on `/send-otp`.
   - **Expected behavior**: send OTP -> change mobile number -> `send-otp` within 60 seconds returns `200`; `send-otp` again to the same number within 60 seconds returns `429`.

2. **Item A4 — Deployment rate-limit safety (`TRUST_PROXY` & login limiter)**:
   - Add an optional `TRUST_PROXY` environment setting (number of proxy hops, off by default), pass it to `app.set('trust proxy', ...)` when set, and document it in `backend/.env.example`. Without this, all clients behind a reverse proxy share a single rate-limit bucket.
   - Configure the login rate limiter with `skipSuccessfulRequests: true` so successful logins do not consume the brute-force budget, while OTP send, verify, and resend limiters continue counting every attempt.

3. **Item 7 — Backend environment validation & npm scripts**:
   - Ensure `backend/.env.example` documents `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `SESSION_SECRET`, `PORT`, `NODE_ENV`, `TRUST_PROXY`, plus SMS/SMTP keys.
   - Fail fast at startup with a clear error naming missing required variables before attempting a DB connection, and provide `dev`, `start`, `db:init`, `db:seed`, and `test` scripts in `backend/package.json`.

4. **Item 10 — Shared password strength validation on registration & password reset**:
   - Apply the same rule implemented in `frontend/src/services/passwordValidation.js` inside backend registration and password-reset validators:
     - Length: 12 to 128 characters.
     - Character variety: at least **3 of 4** classes — uppercase (`A-Z`), lowercase (`a-z`), number (`0-9`), symbol (`[^A-Za-z0-9]`).
     - Repetition check: reject passwords consisting of one repeated character (`aaaaaaaaaaaa`), 4+ consecutive identical characters, or simple repeating patterns (`abababababab`, `Ab1!Ab1!Ab1!`).
   - Do **not** apply this rule to `/auth/login` so existing users with older passwords can still sign in.

### 2. Phase 1 Backend Behaviors Required by the Frontend

- **Real session termination**: `POST /api/auth/logout` must destroy the server session and clear the session cookie so `GET /api/auth/me` immediately returns `401`.
- **CSRF lifecycle & JSON errors**: `GET /api/csrf-token` must remain exempt from CSRF checks and stay synchronized across session regeneration/destruction; invalid CSRF tokens must return JSON `403`.
- **Rate limiters**: Raise the general API ceiling appropriately for normal portal usage while keeping strict route limiters on `/auth/login`, `/register`, `/otp/*`, `/auth/forgot-password`, `/auth/verify-reset-otp`, and `/enquiries/:id/*-otp`. Return JSON `{ success: false, message }` on `429`.
- **Verified mobile check on OTP send**: `POST /api/enquiries/:id/send-otp` must inspect verified status on the enquiry and return `200 { success: true, alreadyVerified: true, message }` without sending SMS when the number is already verified.
- **Submission immutability & post-submit additions**:
  - `PATCH /api/enquiries/:id` and `POST /api/enquiries/:id/submit` must return `409` when `enquiry.status !== 'draft'`, leaving saved data untouched.
  - `POST /api/enquiries/:id/documents` must validate MIME type (PDF, PNG, JPEG, WebP), enforce the 5 MB cumulative cap and max file count server-side, append uploaded files even after submission, and record each upload in `enquiry.history`.
  - `POST /api/enquiries/:id/replies` must append customer messages (`sender: 'customer'`) returned on `GET /api/enquiries/:id`.
