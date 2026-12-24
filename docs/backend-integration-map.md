# FinConnect frontend ↔ DSA Loan backend: integration map

Prepared 2026-12-15 by reading both repositories. Nothing was run against a live Frappe site.

**Status update (same day):** the backend developer replied. Her answers are recorded in section 8 and drive the first API proposal in [customer-api-proposal.md](./customer-api-proposal.md). In short: she agrees to add customer-facing methods (sign-up, create enquiry as a CRM Lead, my enquiries, then document upload and messages), the products are the 5 home-loan types, `/dashboards` is out of version 1, and the first thing to agree is the method names and request/response format.

- **Frontend:** `Gauresh1234/DSA_Frontend` → `frontend/` (Vue 3). Its `backend/` folder is an Express stand-in used for development only.
- **Real backend:** `kalyanitangade4/DSAHomeLoan` (private) → Frappe v16 app `dsa_loan`, which needs ERPNext and Frappe CRM.

Labels used below:
- **[repo]** read directly from the backend code or JSON.
- **[verify]** general Frappe behaviour that must be checked on your site (v16).
- **[proposal]** a suggestion that needs a team decision.

---

## 1. The main finding

The backend is a **staff** application. Its users are agents, branch managers, document verifiers and accountants, working inside the Frappe admin screens. **[repo]**

It has **no customer self-service**: no customer sign-up or login, no customer OTP, and no API that lets a customer create an enquiry. A "customer" is a `Loan Customer` record that an agent creates after converting a CRM Lead. **[repo]**

The frontend contains two products:

| Frontend part | Routes | Backend support today |
|---|---|---|
| Customer portal (login, register, forgot password, OTP, enquiry wizard, EMI calculator, enquiry list and details) | `/login`, `/register`, `/forgot-password`, `/verify-registration-otp`, `/dashboard`, `/profile`, `/enquiries/*` | **None.** Needs new backend work. |
| DSA analytics (staff dashboards) | `/dashboards` | **Partial.** It already speaks Frappe, but its role names, record names and dashboard definitions do not exist in the backend (section 5). |

## 2. Decision needed (owner: whoever owns the product)

How do customers reach the backend?

- **Option 1 (recommended): add customer-facing methods to the Frappe app.**
  - A customer enquiry creates a **CRM Lead**, which an agent qualifies and converts.
  - The backend already points this way: the lead validation lets a Guest-created lead have no branch, the lead has a `preferred_branch` field "the branch the customer would like to deal with", and a lead without an owner goes to its branch's default agent. **[repo: crm_lead.py]** Guest create permission on CRM Lead is not set up in the repo, so that part still has to be built.
  - Customer accounts need Frappe website users linked to `Loan Customer` (section 4).
- **Option 2: make this frontend staff-only.** Drop the customer portal and keep `/dashboards`.
- **Option 3: keep a separate customer service (the Express stand-in grows up) that pushes leads into Frappe.** More moving parts; I would avoid it.

Until this is decided, do not build more on the Express backend.

## 3. Enquiry wizard → backend fields

Backend sources: `CRM Lead` custom fields (crm_lead.py), `Loan Customer`, `Loan Application` **[repo]**.

| Frontend field | Backend target | Notes / gap |
|---|---|---|
| `product` (9 options) | `loan_type` (5 options) | Backend has **Home Loan, Loan Against Property, Balance Transfer, Plot, Plot + Construction**. Frontend has Home loan, LAP and Balance transfer in common. **Personal, Business, Working capital, Vehicle, Gold and Education have no backend equivalent.** Frontend has no Plot options. **[decision]** |
| *(missing)* | `loan_purpose` | Required on Loan Application and must match the loan type (e.g. Home Loan → Purchase - Ready Property / Purchase - Under Construction / Self Construction / Extension / Renovation). The wizard has no such field. |
| `amount` (₹ lakh) | `estimated_loan_amount` on the lead; `requested_loan_amount` on the application (₹) | Multiply by 100000. |
| `tenure` (years) | `requested_tenure_months` on **Loan Application only** | Multiply by 12. The CRM Lead has no tenure field. **[gap]** |
| `city` ("City or PIN code") | `city` (text) + `state` (one of 36 fixed values) on the lead | Backend wants city and state separately. A PIN is not stored on the lead. |
| `mobile` | `mobile_no` (lead) / `mobile_number` (Loan Customer) | Backend normalises to 10 digits and accepts a leading 91. It warns about an open lead with the same number. |
| `referral` ("partner code") | `referral_agent` (Link → Employee), `dsa_branch`, `franchise` | Franchises and branches have codes (`franchise_code`, `branch_code`); agents do not. Define what code a customer types. **[decision]** |
| `firstName`, `lastName` | `first_name`, `last_name` (lead); `customer_name` (single field) | |
| `email` | `email` | |
| `documents` (this key stores the **PAN**) | `Loan Customer.pan` | PAN is on the customer, not the lead. The backend README says Aadhaar numbers are masked; it says nothing about PAN. |
| `employment` (free text) | `income_profile` (10 values) on the lead → `employment_type` on the customer | `income_profile`: Salaried, Business Owner, Self-employed Professional, Freelancer / Gig Worker, Agricultural Income, Pension, Rental Income, NRI Income, No Independent Income, Other. `Loan Customer.employment_type`: Salaried, Self Employed, Business Owner, Professional. **Use a dropdown.** |
| `employer` | `Loan Customer.employer_business_name` (lead: `organization`) | |
| `income` | `Loan Customer.monthly_income` | Not on the lead. |
| `propertyName` | no field | Closest: `property_address` (Small Text) on the application. |
| `propertyValue` | `Loan Application.property_value` | Also `property_type`, `property_city`, `property_state`, `property_pincode`. |
| `coApplicant` (one name) | `Loan Application.co_applicants` (child table) | Each co-applicant must itself be a `Loan Customer`, with relationship (Spouse, Parent, Son, Daughter, Sibling, Other), income and EMI. Much heavier than a text box. |
| `lender` | `Loan Application.lender` | Chosen by staff (lender matching). The customer should not pick one. |
| uploads | `Document Checklist Item.document_file` | Per the README, the checklist is created automatically when an application exists, from the lender's document rules (but see the Lender Document Rule caveat in section 5). A customer cannot upload before that. |
| `consent` | none | No consent field was found, and the repo has a patch named `remove_consent_fields`. Decide where consent is recorded. **[decision]** |
| `phoneVerified`, OTP | none | No OTP concept in the backend. |

Preferences the backend also accepts on a lead (not in the wizard today): `preferred_contact_method` (Phone, Email, WhatsApp, Other) and `preferred_contact_time`. Useful for the "Send OTP" step to be replaced by "How should we contact you?".

## 4. Customer accounts, permissions and security

All of this is missing and must be built in the Frappe app:

1. **Customer identity.** `Loan Customer` has no user link, and all existing permissions are role- and branch-based for staff **[repo]**. A new customer role needs "own records only" access, plus a way to tie a website user to a customer.
2. **Sign-up, login, password reset.** Frappe provides standard methods (`/api/method/login`, `logout`, `frappe.auth.get_logged_user`, user sign-up, reset password by email link) **[verify]**. Password reset in Frappe is a link by email, not the 6-digit code the frontend shows. Mobile OTP (Fast2SMS) would be custom.
3. **Bot protection.** The Express stand-in has a CAPTCHA and strict rate limits. A guest endpoint in Frappe needs its own rate limit and CAPTCHA **[verify: Frappe's rate-limit decorator]**.
4. **CSRF.** Frappe expects the token in the `X-Frappe-CSRF-Token` header on logged-in POSTs. **Verified on a running site (section 9): Frappe never sets a `csrf_token` cookie.** The token lives in the session and Frappe's own CRM app receives it through its page template. So the cookie-reading code in `frontend/src/services/frappeDashboardApi.js` and `frappeAdapter.js` cannot work. The token has to be handed to the frontend, either by a whitelisted method (proposal: include it in the response of `me`, see customer-api-proposal.md) or by serving the app from a Frappe `www` page that injects it.
5. **Hosting.** Serve the built frontend from the same Frappe site to avoid cookie and CORS problems. Otherwise add the exact frontend origin to `allow_cors` in `site_config.json`.
6. **Customer must not see internal data.** Many backend fields are staff-only (risk score, lender matches, commission, CIBIL).

## 5. `/dashboards` (staff analytics) → backend

What the frontend asks for, versus what exists:

| Frontend expects | Backend reality |
|---|---|
| Method `dsa_dashboards.api.get_persona_context` | Not in this repo. The frontend falls back to Frappe's role list when it is missing. |
| Frappe `Dashboard`, `Number Card`, `Dashboard Chart` records | None are shipped. The backend's dashboards are custom desk pages (`dsa_admin_dashboard`, `dsa_agent_dashboard`, `dsa_accounts_dashboard`, `document_verifier_dashboard`, `dsa_branch_dashboard` and three franchise dashboards). |
| Roles: DSA Business Head, DSA Finance, DSA Sales Manager, DSA Lender Relations, DSA Operations, DSA Partner Manager, DSA Advisor, DSA Partner | **None exist.** Backend roles: DSA Admin, DSA Operations Manager, DSA Accounts, Document Verifier, DSA Branch Manager, DSA Agent, Franchise Partner, Franchise Branch Manager, Franchise Agent. **Result today: everyone except System Manager sees "no dashboard access".** |
| DocType `Loan Enquiry` | `Loan Application` |
| `Enquiry Document` | `Document Checklist` (parent) with child table `Document Checklist Item` |
| `Lender Query` | **Removed by the backend** (patch `remove_legacy_doctypes`). A query is now only the status `Query Raised`. |
| `Disbursal` | `Loan Disbursement` |
| `Commission Invoice` | Exists, same name |
| `Partner Payout`, `DSA Partner` | No match. Candidates: `Franchise Settlement`, `Franchise`, `Agent Master` |
| `Lender Login` | The README lists it (and `Lender Document Rule`, which drives the document checklist), but neither folder is in the repo's doctype directory and a patch (`remove_logins_rules_and_primary_customer`) appears to remove them. The README looks out of date. Confirm with Kalyani. |

**[proposal]** persona mapping, to confirm with the product owner:

| Frontend persona | Likely backend role |
|---|---|
| System admin | System Manager |
| Business head | DSA Admin |
| Finance | DSA Accounts |
| Sales manager | DSA Branch Manager, Franchise Branch Manager |
| Credit and operations | DSA Operations Manager, Document Verifier |
| Advisor / RM | DSA Agent, Franchise Agent |
| Referral partner / Channel partner manager | Franchise Partner |
| Lender relations | no equivalent |

Also decide whether `/dashboards` **replaces** or **duplicates** the backend's own desk dashboards.

Link check **[verify]**: the backend routes to `/desk/...` (Frappe v16), while the frontend builds `/app/...` links (`cardHref`, `openFrappeDashboard`).

## 6. Status mapping

Frontend stages: draft, submitted, documents_verified, with_lender, sanctioned, disbursed.

Backend `Loan Application.final_status` **[repo]**: Qualification, Documents Pending, OCR Processing, Verification, Risk Review, Lender Matching, Draft, Ready for Submission, Submitted, Under Review, Query Raised, Sanctioned, Rejected, On Hold, Partially Disbursed, Disbursed, Withdrawn, Closed. Lead side: `qualification_status` New, Contacted, Qualified, Needs Information, Not Eligible, Converted, Lost.

**[proposal]**

| Frontend | Backend |
|---|---|
| submitted | CRM Lead created; or Loan Application in Qualification / Draft / Documents Pending |
| documents_verified | Verification complete, up to Ready for Submission |
| with_lender | Submitted, Under Review, Query Raised, On Hold |
| sanctioned | Sanctioned |
| disbursed | Partially Disbursed, Disbursed |

**Gaps:** the frontend has no screen for Rejected, Withdrawn, Closed, Lost or Not Eligible. Internal stages (Risk Review, Lender Matching, OCR Processing) should be hidden from customers. The "reply to the lender" feature has no backend home since Lender Query was removed.

## 7. What each side must do

**Backend developer (Kalyani's app):**
1. Customer entry points (Option 1): guest-safe enquiry creation as a CRM Lead, customer sign-up and login, customer ↔ `Loan Customer` link, "own records only" permissions, rate limits and CAPTCHA.
2. A read method returning a customer's enquiries with customer-safe statuses.
3. Document upload against a checklist item, and a place for customer messages.
4. Dashboard definitions (Dashboard, Number Cards, Dashboard Charts) and roles for `/dashboards`, or confirm it is dropped.
5. Remove `site_backup/` from the repository (database dump and 39 uploaded files, including ID images); keep the repo private; update the README (Lender Login / Document Rule).

**Frontend developer:**
1. Keep every HTTP call in the service layer behind one adapter, so Express and Frappe can be swapped.
2. Align `/dashboards` roles, record names and links once decisions in section 5 are made.
3. Change the wizard fields once section 3 decisions are made.

## 8. Decisions

Answers from the backend developer (Kalyani), 2026-12-15, and what is still open.

| # | Decision | Status | Answer / next step |
|---|---|---|---|
| 1 | Customer entry model (section 2) | **Decided: Option 1** | Add customer-facing methods to the Frappe app. Order: sign-up, create enquiry (creates a CRM Lead), my enquiries; then document upload and messages. Agree method names and request/response format first (see customer-api-proposal.md). |
| 2 | Loan products | **Decided** | Build for the 5 backend types: Home Loan, Loan Against Property, Balance Transfer, Plot, Plot + Construction. The frontend's Personal, Business, Working capital, Vehicle, Gold and Education products go away. Loan purpose is required and depends on the type (section 3). |
| 3 | Consent | **Decided (backend to add)** | Not stored today. Add consent, timestamp and source to the CRM Lead. |
| 4 | Referral / partner code | **Decided (2026-12-16)** | `referral_code` on Agent Master. Unknown codes are rejected with a clear message. The referring agent owns the lead. |
| 5 | Are submitted enquiries locked for customers? | **Decided (2026-12-16)** | Customers cannot edit a submitted enquiry; the agent edits the lead. |
| 6 | `/dashboards` | **Decided: out of version 1** | The backend's dashboards are custom desk pages, not Dashboard / Number Card records. Leave `/dashboards` out of the first version. |
| 7 | Roles | **Decided** | Use the backend's roles (DSA Admin, DSA Operations Manager, DSA Branch Manager, DSA Agent, Document Verifier, DSA Accounts, Franchise Partner, Franchise Branch Manager, Franchise Agent). Because `/dashboards` is out of version 1, this work waits. |
| 8 | Where to run it | **Info** | No shared test site yet; it runs only on her machine. Versions: Frappe 16.60.2, ERPNext 16.60.0, Frappe CRM 16.5.1. Local setup: v16 bench, install ERPNext and CRM, finish the ERPNext setup wizard, install `dsa_loan`, run migrate; sample data with `scripts/load_sample_data.py`. |

Kalyani confirmed the version 1 proposal on 2026-12-16 (with `sign_up` taking no password). What is still open is listed in section 8 of customer-api-proposal.md.

## 9. Checked against a running site

On 2026-12-15 a local Frappe site (`dsaloan.local`, Frappe 16.62.0, ERPNext 16.63.0, CRM 1.92.0, `dsa_loan` 0.0.1) was tested with **guest requests and one deliberately fake login only**. No real login was made, so logged-in responses are **not** verified.

| Check | Result |
|---|---|
| `GET /api/method/ping` | `{"message":"pong"}` |
| `frappe.auth.get_logged_user` as a guest | **Refused (permission error, "not whitelisted / login to access").** It is a login-required method that returns the session user. It does not answer `"Guest"`. |
| Login with a fake user | HTTP 401, `message: "Invalid login credentials"`, `exc_type: AuthenticationError` |
| Login request without a CSRF token | Accepted (reaches the credential check) |
| `csrf_token` cookie | **Not set** (a guest page sets only `sid`, `user_id`, `full_name`, `system_user`, `user_lang`). Frappe core never sets it. CRM injects the token via its page template. `get_csrf_token` is not whitelisted. |
| A method that does not exist | HTTP 417, `ValidationError`, "Failed to get method for command … No module named …" |
| Built-in self sign-up (`Website Settings → disable_signup`) | **1 = disabled** on this site, so the proposed custom `sign_up` method must create the user itself. |
| Password policy (`System Settings`) | Enabled, minimum score 2 on this site |
| Data on the site | 5 lenders, 3 DSA branches, 2 franchises, 20 loan customers, 21 CRM leads, 15 loan applications, 9 disbursements, 19 document checklists |
| Roles found | DSA Admin, DSA Operations Manager, DSA Branch Manager, DSA Agent, DSA Accounts (the Franchise roles and Document Verifier do not match the "DSA" search) |

Consequences: the frontend's Frappe code assumed a `"Guest"` answer and a `csrf_token` cookie. Both are wrong on this version. The existing `/dashboards` page has the same cookie assumption.
