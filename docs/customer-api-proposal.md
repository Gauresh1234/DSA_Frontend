# Customer API: version 1 proposal

For: Kalyani (backend) and the frontend team. Status: **agreed for version 1 with the changes below** (Kalyani, 2026-12-16). Written 2026-12-15 after her first reply (see `backend-integration-map.md`, section 8).

**Frontend change, 2026-12-22 (not yet agreed with backend):** the frontend went back to the original flow: a 6-digit emailed code, with password, security questions and CAPTCHA at sign-up, and a code-based password reset. This replaces the first bullet below and the `sign_up` and email-link sections. The methods it needs are in `backend-contract.md`, sections 1 and 5.

**Changes agreed on 2026-12-16 (these override anything below that says otherwise, except the note above):**
- `sign_up` has **no password**. The customer sets it from the emailed link, so nobody can log in before verifying their email. Password reset is also an emailed link.
- Default intake branch is a configurable setting. Branch order: referral code's agent branch, then the customer's preferred branch, then the default.
- `referral_code` lives on Agent Master. An unknown code is **rejected with a clear message**. The referring agent **owns the lead**.
- A **Converted lead with no application yet** shows as stage `in_review`.
- Customers do **not** see the duplicate-mobile warning (it could expose another person's lead ID).
- Open enquiries are capped at 5 per customer, with rate limits. Customers cannot edit a submitted enquiry; the agent edits the lead.
- The built frontend is served from the Frappe site. Version 1 leaves out `/dashboards`, document upload and messages.
- Backend also copies the tenure from the lead to the loan application.

Goal of version 1: a customer can **sign up, log in, send a loan enquiry (it becomes a CRM Lead) and see its progress**. Document upload and messages come right after (section 6). `/dashboards` is out of version 1.

Labels: **[repo]** read in `dsa_loan`; **[verify]** Frappe behaviour to check on v16.60 (I had no running site); **[proposal]** my suggestion.

---

## 1. Conventions

- **New file** `dsa_loan/dsa_loan_portal/customer_portal.py`, following the repo's pattern (`flow.py`, `crm_lead.py`). Methods are called as `/api/method/dsa_loan.dsa_loan_portal.customer_portal.<name>`. **[repo]**
- **Success:** Frappe wraps whatever the method returns as `{ "message": <return value> }`. **[verify]**
- **Errors:** validation problems (`frappe.throw`) come back as HTTP 417 with `_server_messages`; permission problems as 403; not logged in as 401 or 403. The frontend adapter turns all of these into one message string. **[verify]**
- **CSRF:** logged-in POSTs need the header `X-Frappe-CSRF-Token`. There is no cookie to read; `me` (3.2) hands the token to the frontend. Login itself works without a token. **[verified on a local site]**
- **Failed requests:** wrong login is HTTP 401 `Invalid login credentials`; a missing method is HTTP 417 "Failed to get method for command …". **[verified on a local site]**
- **Money and time:** amounts are rupees (a number, not lakh); tenure is in **months**, matching `requested_tenure_months`. **[repo]**
- **Customers get no DocType permissions.** The customer role has **no** desk or REST access to CRM Lead, Loan Customer or Loan Application. Every read and write goes through the methods below, which run on the server, filter by the logged-in user and return only customer-safe fields. This stops a customer calling `/api/resource/CRM Lead` and reading staff-only fields (score, notes, owner, risk). **[proposal]**
- **Rate limits:** every guest method and `create_enquiry` need a rate limit (Frappe has a rate-limit decorator for whitelisted methods). **[verify]**

## 2. New fields and role

On **CRM Lead** (custom fields, added next to the existing enquiry fields): **[proposal]**

| Field | Type | Why |
|---|---|---|
| `portal_user` | Link → User | Which customer account sent the enquiry (read filter). |
| `requested_tenure_months` | Int | The lead has no tenure field today. |
| `consent_given` | Check | Kalyani's suggestion. |
| `consent_at` | Datetime | Kalyani's suggestion. |
| `consent_source` | Select: Customer Portal, Agent, Phone, Branch | Kalyani's suggestion. |
| `consent_text_version` | Data | Which wording the customer accepted. |
| `referral_code_used` | Data | What the customer typed, even if it did not resolve. |

Also: add the value **Customer Portal** to the lead sources (`LEAD_SOURCES` in `crm_lead.py`), a **`referral_code`** field (Data, unique) on **Agent Master**, and a role **DSA Portal Customer** with no DocType permissions.
Later, once an enquiry is converted, the same `portal_user` should be copied to **Loan Customer** so the customer can see their application.

## 3. Methods

### 3.1 `sign_up` (guest, POST)

Request:
```json
{
  "first_name": "Asha", "last_name": "Tester",
  "email": "asha@example.com", "mobile": "9876543210",
  "consent": { "accepted": true, "version": "2026-12" }
}
```
Response: `{ "status": "verification_sent" }`

- Creates a Website User with role **DSA Portal Customer**, mobile stored on the user, and sends Frappe's standard **email verification link**. **[verify]** Frappe's built-in self sign-up (`disable_signup`) is switched **off** on the local test site, so this method must create the user itself and must not rely on that setting. **[verified on a local site]**
- Mobile is checked with the existing `clean_mobile` (10 digits, optional 91). **[repo]**
- **No password is sent.** The customer sets it on Frappe's set-password page, reached from the emailed link, and Frappe's password policy (System Settings) enforces its strength there. The user cannot log in before then. **[agreed 2026-12-16]**
- After setting the password Frappe logs the customer in, and a role home page for DSA Portal Customer sends them to `/customer`, not the Frappe desk. The frontend calls `me` when it loads and shows the login page only if that fails. **[agreed 2026-12-16, see section 8]**
- To avoid revealing which emails are registered, an already-registered email gets the same response as a new one. **[proposal]**
- **Not in version 1:** CAPTCHA, security questions, the 6-digit email OTP. The frontend will drop those screens.

### 3.2 Login, logout, current user

- Login: `POST /api/method/login` with `{ "usr": email, "pwd": password }`. Logout: `POST /api/method/logout`. Both are standard Frappe. **[verify]** The frontend adapter already calls them.
- **Forgot password:** Frappe's standard reset sends an email link (not an OTP). The frontend replaces its 3-step OTP screen with one "email me a link" step. **[verify]**
- **`me`** (**GET only**, logged in): returns what the dashboard header needs, **and the CSRF token**. It is GET because after a page reload a POST would need the token the frontend does not have yet. **[agreed 2026-12-16]**
```json
{
  "email": "asha@example.com", "first_name": "Asha", "last_name": "Tester", "mobile": "9876543210",
  "csrf_token": "<value of frappe.sessions.get_csrf_token()>"
}
```
Guest or a staff user without the customer role gets a permission error. The frontend calls this when the app loads and again after every login (the session, and so the token, changes at login), keeps the token in memory and sends it as `X-Frappe-CSRF-Token` on every POST. **Why:** on a running v16.62 site, Frappe never sets a `csrf_token` cookie, `get_csrf_token` is not whitelisted, and `frappe.auth.get_logged_user` is login-required (a guest gets a permission error, not `"Guest"`). **[verified on a local site]** The alternative is serving the built frontend from a Frappe `www` page that injects the token, as the CRM app does.

### 3.3 `create_enquiry` (logged in, POST)

Name, email and mobile are taken from the logged-in user. The customer does not retype them.

Request:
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
  "preferred_contact_time": "Evening (4 - 8 pm)",
  "preferred_branch": "LFS-PUN-01",
  "referral_code": "AGT-0042",
  "consent": { "accepted": true, "version": "2026-12" }
}
```
Required: `loan_type`, `loan_purpose`, `amount`, `tenure_months`, `city`, `state`, `income_profile`, `consent.accepted`. Optional: the rest.

Response:
```json
{ "id": "CRM-LEAD-2026-00012", "reference": "CRM-LEAD-2026-00012", "stage": "received", "created": "2026-12-15 11:02:00" }
```

Rules:
- `loan_type` is one of the 5 values; `loan_purpose` must belong to that type (existing rule in `validate_enquiry`). **[repo]**
- `income_profile` is one of the 10 values on the lead. **[repo]**
- `amount` > 0; `tenure_months` between 12 and 360. **[proposal]**
- `state` is one of the 36 fixed values. **[repo]**
- Creates a **CRM Lead** with `source = Customer Portal`, `portal_user` = the customer, consent fields filled (`consent_source = Customer Portal`), `qualification_status = New`. Default lead status stays Warm. **[repo + proposal]**
- **Branch and owner.** If the lead has no `dsa_branch`, `lead_validate` throws "Pick the DSA Branch" for any non-Guest user. **[repo: crm_lead.py]** So the method must set a branch itself, in this order: the referral code's agent branch, then `preferred_branch`, then a default **intake branch** that an admin configures. Once the branch is set, the existing `lead_before_insert` hands the lead to the branch's default agent. **[repo]**
- **Referral code:** looked up on Agent Master `referral_code`; it sets `referral_agent`, `dsa_branch` and franchise. An unknown code is rejected with a clear message so the customer can fix it. **[proposal, open]**
- **Duplicates:** the existing check warns on an open lead with the same mobile; it does not block. Add a cap of 5 open enquiries per customer to limit spam. **[proposal]**

### 3.4 `my_enquiries` (logged in, GET)

Response:
```json
{
  "items": [
    {
      "id": "CRM-LEAD-2026-00012",
      "reference": "CRM-LEAD-2026-00012",
      "loan_type": "Home Loan",
      "loan_purpose": "Purchase - Ready Property",
      "amount": 5000000,
      "tenure_months": 240,
      "city": "Pune",
      "stage": "received",
      "stage_label": "Enquiry received",
      "action_needed": false,
      "application_id": null,
      "created": "2026-12-15 11:02:00",
      "updated": "2026-12-15 11:02:00"
    }
  ]
}
```
`get_enquiry(id)` (GET) returns one item in the same shape. Both return only records where `portal_user` is the caller; anything else is "not found". Never return lead score, notes, owner, risk, lender matches or commission.

## 4. Customer-safe status mapping

The customer sees a **stage** plus a separate **`action_needed`** flag. Internal names (Risk Review, Lender Matching, OCR Processing) are never shown. **[proposal]**

| Backend value | `stage` | `stage_label` | `action_needed` |
|---|---|---|---|
| Lead: New | `received` | Enquiry received | no |
| Lead: Contacted, Qualified | `in_review` | An advisor is reviewing your enquiry | no |
| Lead: Converted, no application yet | `in_review` | An advisor is preparing your application | no |
| Lead: Needs Information | `in_review` | We need more information from you | **yes** |
| Application: Qualification, Verification, OCR Processing | `documents` | Checking your documents | no |
| Application: Documents Pending | `documents` | Documents needed | **yes** |
| Application: Risk Review, Lender Matching, Draft, Ready for Submission | `in_review` | Preparing your application | no |
| Application: Submitted, Under Review, On Hold | `with_lender` | With the lender | no |
| Application: Query Raised | `with_lender` | The lender has a question | **yes** |
| Application: Sanctioned | `sanctioned` | Sanctioned | no |
| Application: Partially Disbursed, Disbursed | `disbursed` | Disbursed | no |
| Application: Closed | `closed` | Closed | no |
| Lead: Not Eligible, Lost; Application: Rejected, Withdrawn | `not_proceeding` | Not going ahead | no |

Once an application exists for the lead, its status wins over the lead's. **[proposal]**

## 5. What changes in the frontend (version 1)

- **Wizard:** 10 steps become 3: (1) loan type, purpose, amount, tenure; (2) city, state, income profile, contact preference, optional branch and referral code; (3) consent and submit. The mobile OTP, PAN, employer and income, property, co-applicant, document, lender and review steps go away; the agent collects those after conversion.
- **Products:** the 9 products become the 5 backend types, with a loan-purpose dropdown that depends on the type.
- **Sign-up and password reset:** no CAPTCHA, security questions or OTP; email-link verification and reset instead.
- **My enquiries:** shows `stage` and `action_needed`. No "Edit" on a submitted enquiry.
- **Out of version 1:** `/dashboards`, replies to the lender, document upload.

## 6. Version 1.1: documents and messages (sketch, not final)

- **`attach_document(application, document_name, file)`:** a server method that attaches the file to the matching **Document Checklist Item** and sets its status to Received (checklist rows are child rows, so the generic upload call may not fit). **[verify]**
- **`send_message(id, message)`:** stored as a Comment on the lead or application so staff see it in the timeline. **[verify]**
- Both only work once an application and its checklist exist.

## 7. Questions for Kalyani (all answered 2026-12-16; new points are in section 8)

1. **Intake branch:** is a configurable default "web intake" branch acceptable, with the customer's preferred branch and the referral code overriding it?
2. **Referral code:** is `referral_code` on Agent Master right? What should happen for an unknown code: reject it (my proposal) or keep the lead and flag it?
3. **Stage mapping** (section 4): are the labels and groupings right?
4. **Verification:** is email-link verification and reset (instead of OTP codes) fine for version 1? Mobile numbers stay unverified until an agent calls.
5. **Customer role with no DocType permissions** (section 1): any problem with that approach?
6. **Spam limits:** is a cap of 5 open enquiries per customer and a rate limit on guest methods acceptable?
7. **Hosting:** can the built frontend be served from the Frappe site, so cookies and CORS stay simple?
8. **Submitted enquiries:** customers cannot edit them; the agent edits the lead. OK?

## 8. New points raised by the frontend (2026-12-16)

1. **Where the customer lands after the email link.** Both the verification link and the reset link open a Frappe page. After the password is set, send the customer to the portal login (for example by a role home page for DSA Portal Customer, or a redirect), not the Frappe desk. Which URL?
   **Answer:** a role home page for DSA Portal Customer. Frappe logs the customer in as soon as they set the password, so they arrive at `/customer`. The frontend calls `me` on load and shows login only if it fails.
2. **Resend verification.** If the link expires, what does the customer do? Version 1 plan: repeat sign-up (same response). Is a `resend_verification` method wanted instead?
   **Answer:** repeating sign-up is fine, no resend method. If the account has no password yet, a new link is sent; the response is the same in every case. Frappe's default link expiry is 20 minutes, so the "check your email" screen says the link expires and the customer can sign up again for a new one.
3. **Hosting path.** The frontend builds for the base path `/customer/` (router base from `BASE_URL`; `npm run build:customer`). Not `/portal/`, because Frappe already has its own page there. Deep links such as `/customer/enquiries/CRM-LEAD-2026-00012` need a catch-all route to the SPA's `index.html` on the Frappe side.
   **Answer:** `/customer/` agreed. Kalyani adds the page and the catch-all route for deep links.
4. **Preferred branch.** Customers do not know branch codes. Version 1 frontend will **not** send `preferred_branch`; the default intake branch and the referral code decide. If a branch picker is wanted later, a public `list_branches` method (name, city, state) is needed.
   **Answer:** fine to leave out. Enquiries use the referral code's branch, or else the default intake branch. `list_branches` can come later.
5. **CSRF token.** `me` returns `csrf_token` (see 3.2), because Frappe never sets a `csrf_token` cookie. Please confirm.
   **Answer:** agreed. `me` returns `csrf_token` and is GET only (a POST after a page reload would need the token the frontend does not have yet). The frontend calls `me` again after every login, because the token changes with each session.
6. **Consent wording.** The frontend sends `consent.version`. Who supplies the approved consent text and its version string? The frontend uses a placeholder constant until it is given.
   **Answer:** keep the placeholder for now. Kalyani will confirm who approves the wording and send the final text and version. We must not go live with the placeholder.
7. **Errors.** Please raise validation problems with `frappe.throw` and a plain-language message (the frontend shows it as is), including the unknown-referral-code message and the 5-open-enquiries limit.
   **Answer:** yes, plain `frappe.throw` messages. Some existing messages and Frappe's own can contain HTML tags, so the frontend strips the tags and shows the result as text, never as HTML.
8. **Local test.** A site with your methods on it would let the frontend be tested end to end. The local `dsaloan.local` site can be used once the methods are installed.
