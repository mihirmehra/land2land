# Land2Land Payment Process

> Code-based reference for the current Razorpay subscription checkout implementation. This document describes what the repository does today; it does not claim that every production host has these variables configured. Never put real credentials in this file or commit a populated `.env` file.

## Scope

Land2Land currently uses Razorpay Standard Checkout for paid associate subscriptions. Each checkout creates a one-time Razorpay Order; recurring billing, automatic renewal, saved payment instruments, and separate refunds are not implemented in this flow. Plan billing cycle/duration determines subscription entitlement/expiry after payment, not a recurring Razorpay charge. Plan configuration and assignment are part of the flow. The public pricing/showcase section displays plan benefits and links to the associate plan screen, but it does not itself charge a customer. Digital showcase credits and homepage promotion benefits are granted by a subscription plan; they are not separate checkout items. Payment methods presented inside Razorpay are controlled by the Razorpay checkout/account configuration; the app does not collect card or bank details itself.

## End-to-end flow

1. An authenticated associate opens `/associate/subscription` (the legacy `/agent/subscription` page renders the same component).
2. The browser fetches the associate subscription overview, including active plans and purchase flags.
3. The associate selects an eligible plan. The browser sends only its `planCode` to `POST /api/agent/subscription/checkout`; it does not set the authoritative price.
4. The server validates the associate, Razorpay credentials, plan status, purchase flag, price, and INR amount. It writes a pending payment record before creating the Razorpay order.
5. The server creates the Razorpay order from the database price and returns the public Key ID, order details, plan display data, and associate prefill values. Razorpay Checkout is loaded in the browser and opened with that order.
6. On the Razorpay success callback, the browser sends the order ID, payment ID, and Razorpay signature to `POST /api/agent/subscription/checkout/verify`.
7. The server checks ownership of the order and the signature, fetches the payment directly from Razorpay, and requires a captured payment that matches the stored order, amount, and currency.
8. `assignAgentPlan` applies the plan inside a MongoDB transaction. It marks the payment paid and records the subscription/payment references. The UI reports success and revalidates the associate overview.
9. Separately, Razorpay may send events to `POST /api/webhooks/razorpay`. The webhook verifies its signature and uses the same server-side fulfillment function for `payment.captured`.

**A browser callback or a webhook payload alone is not considered proof of payment.** Successful fulfillment requires a live server-to-Razorpay payment lookup showing `captured` plus matching order ID, exact amount, and currency.

## Payment-specific file structure

```text
.env.example
package.json
lib/
  agent-subscriptions.ts                 # payment collections/indexes, overview, transactional plan fulfillment
  models.ts                              # subscription/payment TypeScript model declarations
  razorpay.ts                            # credentials, Razorpay SDK calls, HMAC verification
  razorpay-fulfillment.ts                # gateway fetch + match checks + plan assignment
app/
  associate/subscription/page.tsx          # associate plan page route
  agent/subscription/page.tsx              # legacy route alias to the same page component
  admin/payments/page.tsx                  # admin payment history route
  admin/subscription-plans/page.tsx        # admin plan configuration route
  admin/agents/page.tsx                    # admin agent listing/analytics route
  admin/agents/[id]/page.tsx               # admin associate detail/history route
  api/
    agent/subscription/route.ts             # associate overview and payment history
    agent/subscription/plans/route.ts       # associate plan list endpoint
    agent/subscription/checkout/route.ts    # create local record + Razorpay order
    agent/subscription/checkout/verify/route.ts # verify and fulfill checkout result
    webhooks/razorpay/route.ts              # signed Razorpay event receiver
    admin/payments/route.ts                 # filtered/paginated payment history
    admin/agents/[id]/route.ts              # admin associate overview, including payment history
    admin/agents/analytics/route.ts         # admin verified-revenue/subscription analytics
    admin/agents/[id]/subscription/route.ts # manual plan assignment/adjustment (not a payment)
    admin/subscription-plans/route.ts       # admin plan list/create
    admin/subscription-plans/[id]/route.ts  # admin plan update/deactivation
    admin/subscription-plans/initialize/route.ts # seed plan categories
    subscription/plans/route.ts             # public showcase-benefit catalog, not checkout
components/
  associate/agent-subscription-page.tsx  # plan cards, Razorpay Checkout, messages, histories
  admin/payment-management-page.tsx      # payment table and filters
  admin/agent-detail-page.tsx             # admin associate payment history and manual controls
  admin/agent-subscription-analytics.tsx   # verified-revenue/plan analytics display
  admin/subscription-plan-management-page.tsx # edit price, status, purchase-enabled flag
  pricing/showcase-plans.tsx              # public benefit cards and link to associate plans
  dashboard/unified-sidebar.tsx            # role navigation links to associate/admin payment pages
  mobile/connectivity-recovery-controller.tsx # avoids offline recovery overlay during Razorpay checkout
```

Shared authentication and MongoDB infrastructure are used by these routes through `lib/auth.ts` and `lib/mongodb.ts`. Razorpay SDK dependency is declared in `package.json` (`razorpay`).

## Browser behavior and methods

### `components/associate/agent-subscription-page.tsx`

- `loadRazorpayCheckout()` reuses an existing Razorpay script or loads `https://checkout.razorpay.com/v1/checkout.js`; rejects if the script fails or the global `window.Razorpay` is unavailable.
- `startCheckout(planCode)` sends the selected code to the server, creates a Razorpay Checkout instance using the order returned by the server, and supplies associate name/email/phone for prefill.
- Checkout `handler` posts the returned `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature` to the verify endpoint. A successful response shows confirmation and refreshes `/api/agent/subscription` through SWR `mutate`.
- Checkout `payment.failed` displays Razorpay's failure description when present and clears the in-progress state.
- Modal `ondismiss` tells the associate the checkout closed and no subscription was activated; it does not mark the local payment row failed.
- Network/API/script errors are shown in the page and clear the in-progress state.
- The current-plan button is disabled. Plans with `purchase_enabled === false` cannot be started from the UI.

### Server-side Razorpay helper methods (`lib/razorpay.ts`)

- `getRazorpayCredentials()` reads trimmed `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`; returns `null` if either is missing.
- Internal `getRazorpayClient()` constructs the official SDK client or throws if credentials are absent.
- `createRazorpayOrder({ amountPaise, currency, receipt, notes })` calls Razorpay Orders API and rejects a response whose ID, amount, or currency does not match the request.
- `getRazorpayPayment(paymentId)` fetches a payment directly through Razorpay and requires the response to have both an ID and `order_id`.
- Internal `safeHexHmac(secret, message, signature)` accepts only a 64-character hexadecimal HMAC-SHA256 signature, compares equal-length buffers with `timingSafeEqual`, and fails closed if the secret/signature is missing or malformed.
- `verifyRazorpayCheckoutSignature(orderId, paymentId, signature)` verifies HMAC-SHA256 over `orderId|paymentId` with `RAZORPAY_KEY_SECRET`.
- `verifyRazorpayWebhookSignature(rawBody, signature)` verifies the exact raw webhook body with `RAZORPAY_WEBHOOK_SECRET` (a separate secret configured in the Razorpay webhook settings).

## API contracts and conditions

### `POST /api/agent/subscription/checkout`

**Authentication:** current user must exist and have `user_type === "associate"`. Neither checkout nor verify explicitly checks `account_status`, and `getCurrentUser()` returns the database user without filtering account status. As written, these payment handlers do not themselves block an inactive/suspended associate; add an explicit status check if that is required by policy.

**Request:** JSON `{ "planCode": "..." }`. The server accepts only `starter`, `growth`, `pro`, `business`, `premium`, `enterprise`, and legacy `basic`/`standard` codes. The selected plan must exist, be `active`, have `purchase_enabled === true`, and have a finite price greater than zero.

**Price and entitlement checks:** price and currency are read from MongoDB, not from the browser. Currency must be `INR`. Price is converted to paise with `Math.round(price * 100)` and must be a safe integer of at least 100 paise, with no rounding discrepancy. A paid plan must also have a supported billing cycle and either a valid non-negative publishing quota or unlimited listings; custom cycles require a positive whole-number duration.

**Writes and response:** before calling Razorpay, the handler inserts a `pending` record in `agent_subscription_payments` with associate, plan, amount, currency, generated UUID idempotency key, and timestamps. It creates a receipt based on the local payment record ID and sends associate/plan/payment-record IDs in Razorpay order notes. On success it stores the unique provider order ID and returns `{ keyId, order: { id, amount, currency }, plan, prefill }`.

**Failure behavior:**

- `401`: missing session or user is not an associate.
- `503`: `RAZORPAY_KEY_ID` or `RAZORPAY_KEY_SECRET` is missing.
- `400`: malformed/unsupported plan code; plan inactive/not purchase-enabled/not found; invalid plan price, currency, quota, or duration.
- `502`: Razorpay's order-creation request fails; the pending local payment is changed to `failed` with `failure_reason: "order_creation_failed"`.
- `500`: a database or unexpected failure occurs, including failure to persist an order ID after Razorpay successfully created it. Such a response advises contacting support before retrying.

The handler emits structured server logs for request/authentication, credential presence (booleans only), plan validation, pending record creation, Razorpay order request/result, provider HTTP status/safe error code, and order-ID persistence. Unexpected internal errors include a redacted stack. No key/webhook secrets, card data, or associate contact details are logged. If marking a payment failed also errors, that failure is logged separately and does not replace the original provider failure.

Before inserting a new order, the route unsets legacy `null` values for `provider_order_id` because the sparse unique index still treats explicit null values as indexed values. Each checkout attempt creates a new local payment record and a new UUID; the UUID is stored for audit but this route does not reuse an earlier checkout on retry.

### `POST /api/agent/subscription/checkout/verify`

**Authentication and ownership:** current user must be an associate. The payment row is looked up by both that associate's database ID and the supplied Razorpay order ID; a valid signature cannot be used to verify another associate's order. The handler has no separate `account_status` gate; see the checkout note above.

**Request validation:** accepts Razorpay's `razorpay_order_id` (`order_...`), `razorpay_payment_id` (`pay_...`), and 64-hex-character `razorpay_signature` values.

**Checks, in order:** credentials exist; fields are well-formed; local order exists and belongs to the associate; if already `paid` with a linked subscription, return idempotent success; otherwise local status must be `pending`; HMAC signature must be valid; then `fulfillRazorpaySubscriptionPayment` retrieves the payment directly from Razorpay and matches the payment ID, stored order ID, `captured` status, exact paise amount, and currency.

- `401`: no associate session.
- `503`: payment credentials missing.
- `400`: malformed values, invalid signature, or gateway details do not match.
- `404`: no local order for this associate.
- `409`: payment is not pending/already processed.
- `500`: unexpected verification or database error. The response advises contacting support before trying to pay again; server log avoids returning provider internals.

On success returns `{ success: true }`; repeat verification of a paid payment with linked subscription returns `{ success: true, alreadyProcessed: true }`.

### `POST /api/webhooks/razorpay`

- Node runtime, dynamic/no-store response.
- Requires `RAZORPAY_WEBHOOK_SECRET`; missing secret returns `503`.
- Reads raw body before JSON parsing; maximum payload is 256 KiB (checked from both Content-Length and actual UTF-8 body bytes). Oversize returns `413`.
- Verifies `x-razorpay-signature` against the raw body. Invalid signature or invalid JSON returns `400`.
- Uses `x-razorpay-event-id`, or a SHA-256 body hash when the header is absent; event ID is limited to 200 characters. `razorpay_webhook_events.event_id` has a unique index. Previously seen events return `{ received: true, duplicate: true }`.
- Supported event names are `payment.authorized`, `payment.captured`, and `payment.failed`. Other event names are acknowledged as ignored; they do not fulfill subscriptions.
- A supported event must include string payment and order IDs and match a local Razorpay payment record. Missing details returns `400`; no matching order returns `503` so delivery can be retried.
- `payment.captured` calls the same gateway-fetch-and-fulfill function as browser verification.
- `payment.authorized` and `payment.failed` record provider payment ID/status, last gateway event, and updated time only while the local payment is pending. These events do **not** activate a plan. The local top-level payment status remains pending in this branch.
- Successful handling stores event ID/type/payment ID/result/received time and responds `{ received: true }`. Processing failures return `500` with a retry-delivery message.

The current webhook list does not include `payment.refunded`; refund events are not handled by this route.

## Fulfillment and transaction behavior

### `fulfillRazorpaySubscriptionPayment` (`lib/razorpay-fulfillment.ts`)

1. Requires valid Mongo ObjectIds for the local payment and associate.
2. Requires `provider === "razorpay"` and a stored `provider_order_id`.
3. Fetches the payment from Razorpay and rejects unless ID, order ID, captured status, amount in paise, and currency all match the local record.
4. Calls `assignAgentPlan` with the local payment ID and Razorpay payment ID as the provider reference.
5. Updates gateway payment metadata on the payment record and returns the fetched gateway payment.

### `assignAgentPlan` (`lib/agent-subscriptions.ts`)

This routine is shared by online payment fulfillment and manual administrator assignment. When a payment ID is provided it additionally verifies that the payment belongs to the associate, references the selected plan, is still pending, and has an amount/currency equal to the plan's current configuration. A paid payment with an existing linked subscription is returned idempotently. A non-pending payment or changed price is rejected.

Within `runAgentTransaction`, it requires the associate and plan to exist, requires paid plans to be active, validates quota and dates, supersedes the previous active subscription, creates the new subscription, grants configured showcase credits, and updates the payment row from pending to paid with subscription ID, Razorpay reference/payment ID, captured gateway status, verification timestamp, and `verified_by: "razorpay_signature_and_api"`. Existing published listings are counted as baseline usage. The transaction prevents a partial subscription/payment commit when MongoDB transaction support is available.

A plan must have a publishing limit unless it is configured for unlimited listings. For payment-backed assignment, current plan price/currency must still match the payment. An existing subscription is superseded, not deleted. Subscription expiry and plan entitlements are derived from plan configuration in `lib/agent-subscriptions.ts`.

## Local data model and indexes

Collection names are declared in `SUBSCRIPTION_COLLECTIONS` in `lib/agent-subscriptions.ts`:

- `subscription_plans`: plan price, INR currency, billing/validity, status, quota/benefits, and `purchase_enabled`.
- `agent_subscription_payments`: local payment/order record, provider IDs/status, amount in rupees and paise, currency, local status, timestamps, verification fields, and failure reason.
- `agent_subscriptions`: active/previous associate plan assignments.
- `showcase_credit_transactions`: auditable showcase-credit grant associated with a subscription.
- `razorpay_webhook_events`: event deduplication/processing record (created by webhook route).

`ensureAgentSubscriptionIndexes(db)` creates (among others) an associate+date payment history index, a sparse unique index on `provider_order_id`, a status/verification/plan report index, and a partial unique index allowing only one active subscription per associate. The webhook event collection has a unique `event_id` index.

`AgentSubscriptionPayment` in `lib/models.ts` documents the core local fields. Runtime records also carry Razorpay-specific fields such as `provider_payment_id` and `provider_payment_status`, which are not all represented in that interface; the database is schemaless MongoDB.

## Plan configuration and admin operations

- `/admin/subscription-plans` uses `components/admin/subscription-plan-management-page.tsx` and `/api/admin/subscription-plans` to create plans, `/api/admin/subscription-plans/[id]` to patch or deactivate them, and `/api/admin/subscription-plans/initialize` to seed default categories.
- Only administrators may use these endpoints. Plan validation sets currency to INR, validates status, price, quotas, custom duration, promotion limits, showcase grants, and prevents Free from being purchasable. Paid plan purchase is opt-in (`purchase_enabled` defaults false).
- Checkout checks `purchase_enabled` independently from active status and valid price. Enabling Razorpay keys alone does not make a plan purchasable: configure the plan and set this checkbox after payment setup.
- Plan admin helpers in `lib/agent-subscriptions.ts`: `validatePlanConfiguration()` normalizes/validates plan fields; `initializeDefaultPlanCategories()` upserts default categories; `parseObjectId()` validates Mongo IDs; `serializeMongoValue()` converts Mongo values for JSON; `runAgentTransaction()` wraps multi-document writes; and `recordAgentAdminActivity()` records audited plan changes. These configure entitlements but do not initiate charges.
- `/api/admin/agents/[id]/subscription` can manually assign/change plans, quota, expiry, or usage. This is an administrator operation and does not charge the associate or create a Razorpay payment record.

## Payment history and reporting

- Associate `GET /api/agent/subscription` uses `getAgentSubscriptionOverview` and includes up to 30 payment-history rows for the signed-in associate.
- Admin `GET /api/admin/payments` requires an admin session, filters by local status (`pending`, `paid`, `failed`, `refunded`), plan code (`starter`, `growth`, `pro`, `business`, `premium`, `enterprise`, `basic`, `standard`), subscription purchase type, and inclusive UTC date bounds; it returns 50 rows per page with customer, plan, amount/currency, local status, order/payment IDs, gateway status, and verification date. Invalid filters/dates return `400`; missing/non-admin session returns `401`; unexpected query failure returns `500`. It does not return payment-card/bank details.
- `/admin/payments` renders the list with status/purchase/date filters and pagination.
- Admin associate detail (`GET /api/admin/agents/[id]`) also loads payment history through `getAgentSubscriptionOverview` and renders it in `components/admin/agent-detail-page.tsx`.
- Admin associate analytics (`GET /api/admin/agents/analytics`) computes verified revenue/count from records where `status === "paid"` and `verified_at` exists. It filters date ranges using verification time and sums stored rupee amounts. Its current `plan_code` filter allowlist is `free`, `basic`, `standard`, `premium`, and `business`; it does not include every paid plan code currently accepted by checkout.
- `components/dashboard/unified-sidebar.tsx` exposes links to `/admin/payments`, `/admin/subscription-plans`, and `/associate/subscription` by role.
- `components/mobile/connectivity-recovery-controller.tsx` checks for Razorpay checkout DOM/iframe markers so its offline-recovery UI does not interrupt an in-progress checkout.
- `refunded` appears in the admin status filter/type, but no refund creation, capture reversal, refund webhook, or refund-processing endpoint is implemented in the routes described here. Do not infer that an external refund is reconciled just because the UI can filter for a refunded status.

## Environment variables and deployment

The payment code reads server environment variables:

| Variable | Purpose | Required for |
|---|---|---|
| `RAZORPAY_KEY_ID` | Public checkout key ID returned by the server | Creating an order and loading checkout |
| `RAZORPAY_KEY_SECRET` | Server-side SDK authentication and checkout signature validation | Order creation and verification |
| `RAZORPAY_WEBHOOK_SECRET` | Verifies signed Razorpay webhook body | Webhook route only |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Present as a compatibility/example value in `.env.example`; current checkout component uses `keyId` returned from the server, not this variable | Not read in the current checkout path |

Keep the secret variables server-side. The Key ID may be sent to the browser; the Key Secret and Webhook Secret must never be included in client bundles, responses, logs, or this documentation. Use matching test credentials/webhook configuration for test mode, then matching live credentials for production.

The repository's `.env.example` identifies its production environment template as cPanel and instructs operators to place values in the app's production `.env`, build, and restart the app. Configure variables on the host that actually serves the production domain; configuring a separate Vercel project does not automatically configure another host. Production deployment topology and environment injection are outside this code's control.

## Status and failure semantics

| Local payment status | Meaning in current code |
|---|---|
| `pending` | Local order created; no captured payment has been verified/fulfilled. Authorized or failed webhook events can update only the gateway sub-status while this remains pending. |
| `paid` | Captured gateway payment passed server verification and was transactionally linked to a subscription. |
| `failed` | Currently set when Razorpay order creation fails. Checkout modal failure/dismissal does not automatically update the local top-level status. |
| `refunded` | Type/admin filter value exists; no refund workflow in the routes described here. |

A plan only activates after captured payment is verified server-side, or when an administrator manually assigns it. Closing the modal, browser-side payment failure callback, a valid-looking client response, or an `authorized` webhook does not activate a subscription.

## Operational checklist

1. Confirm production server has `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` available to the Next.js server process; restart/rebuild as required by that host.
2. Confirm chosen plan is active, has valid INR price/quota/duration, and `purchase_enabled` is on.
3. Test with Razorpay test keys first; verify order amount and currency in Razorpay dashboard.
4. If webhooks are enabled, configure `/api/webhooks/razorpay` in Razorpay and set the matching `RAZORPAY_WEBHOOK_SECRET`. Subscribe to the three supported event names above; captured event is the fulfillment event.
5. Test a successful captured payment, a failed payment, modal dismissal, invalid signature, wrong-order/amount mismatch, duplicate verification/webhook delivery, and missing-key behavior in a non-production/test setup.
6. Confirm successful result in associate plan/payment history and admin payment history before enabling real payments.

## Related but not checkout code

`app/api/subscription/plans/route.ts` and `components/pricing/showcase-plans.tsx` expose public Digital Property Showcase benefit counts and a link to `/associate/subscription`; they do not show price, create orders, or process payments. Likewise, `app/api/agent/subscription/plans/route.ts` is an associate-authenticated plan-list API; the current associate subscription component loads plans as part of its overview response rather than calling this separate endpoint directly.
