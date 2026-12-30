# Land2Land — Complete Project Codebase Reference

> Regenerated 2026-12-30 from the current Git-tracked project (previous revision: 2026-12-29). Includes every tracked file and represented folder, static symbol indexes for source modules, and derived indexes for features, page routes, API endpoints, MongoDB collections, and environment variable names. This is not a copy of source bodies or a runtime call graph.

## Scope and inventory

- Git-tracked files: **1,173** (exact paths from `git ls-files`; previous revision: 1,099).
- Directories represented by tracked files: **502**; empty directories are not stored by Git.
- TypeScript/JavaScript-family modules parsed with TypeScript AST: **844**; parser diagnostics: **0**.
- Python modules parsed: **3**; Python functions: **1**; PHP modules reviewed: **1** (no function declarations).
- JavaScript/TypeScript function declarations, function expressions, and arrow callbacks: **6,031**; methods, constructors, and accessors: **29**.
- App Router pages: **197**; API route handler files: **189** exporting **289** HTTP method handlers; MongoDB collection names referenced by string literal: **46**; environment variable names referenced: **44**.
- Ignored dependencies, lockfiles, build output, `.git`, local env files (such as `.env.development.local`), and runtime files are excluded. Secrets and source bodies are not copied.

## Project overview

Land2Land is a Next.js App Router property and agricultural land marketplace for India. It combines public discovery and editorial routes with buyer, associate (formerly "agent"), builder, and administrator workspaces, server-side API routes, shared persistence/integration utilities, and a native mobile shell (Median.co iOS/Android wrapper).

### Stack and commands

- **Framework:** Next.js 16 (`16.0.10`) App Router, React 19, TypeScript 5, ES modules (`"type": "module"`).
- **UI:** Tailwind CSS 4 (`@tailwindcss/postcss`, plus a legacy `tailwind.config.ts`), Radix UI primitives under `components/ui/`, Lucide React icons, Sonner/react-toastify toasts, Embla carousels, Vaul drawers, Recharts, Tiptap 3 rich-text editor.
- **Data fetching:** SWR on the client; Apollo Client + GraphQL tags for admin blog queries (`app/admin/blog/graphql/queries.ts`).
- **Persistence:** MongoDB 7 driver (`lib/mongodb.ts`, `lib/db.ts`, `lib/utils-db.ts`), with multi-document transactions for subscriptions, credits, and showcases (`runAgentTransaction`).
- **Content:** `v0-cms` (Markdown entries in `.v0-cms/guides/`, configured by `v0-cms.config.ts`, read through `lib/cms.ts`) for state-wise land guides; MongoDB-backed blog/news.
- **Integrations:** ImageKit (media uploads), Nodemailer/SMTP (transactional email templates in `lib/email.ts`), pluggable phone-OTP providers (Airtel IQ SMS, MSG91 OTP widget, Twilio Verify, 2factor.in SMS), English/Hindi page localization (`lib/i18n/`) behind `lib/otp-auth/`, the legacy 2factor.in voice-call OTP (`lib/otp.ts`), Firebase/Google and Apple social sign-in (`lib/firebase.ts`, `lib/social-auth.ts`, `app/api/auth/{google,apple}`), Razorpay Orders + signature verification + signed webhooks (`lib/razorpay.ts`, `lib/razorpay-fulfillment.ts`), OneSignal web push, Median native bridge (`lib/median.ts`, `lib/median-server.ts`), Vercel Analytics.
- **Documents/files:** PDFKit (showcase brochures), `qrcode` (showcase QR codes), `xlsx` + `csv-parse` (admin import/export), `sharp`.
- **Validation:** Zod 4 schemas (`lib/schemas.ts`), React Hook Form + resolvers, property required-field validation (`lib/property-validation.ts`), E.164 phone normalization (`lib/phone.ts`), safe redirect targets (`lib/safe-internal-href.ts`), link validation (`lib/link-validator.ts`, tests in `lib/link-validator.test.ts`).
- **Package scripts:** `pnpm dev`, `pnpm build`, `pnpm start`, `pnpm lint`, `pnpm test` (Vitest), `pnpm clean-install`.
- **Routing/configuration:** App Router files under `app/`; root behavior includes `middleware.ts`, `next.config.mjs`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.mjs`, `components.json` (shadcn), `v0-cms.config.ts`, and `.htaccess` (legacy host rules).
- **Companion documents:** `PAYMENT_PROCESS.md` (Razorpay subscription checkout flow, file map, and operational notes), `LAND2LAND_ENHANCEMENTS.md`, `README.md`, and this file.

### Authentication and roles

- Sessions are an HMAC-SHA256 signed token (`lib/session-token.ts`: `createSessionToken`, `verifySessionToken`) stored in the `auth_token` cookie and keyed by `AUTH_SECRET` (falls back to `MONGODB_URI` when unset).
- `lib/auth.ts` exposes `getCurrentUser`, `requireAuth`, `requireAdmin`, `requireAssociate`, `hashPassword`, and `verifyPassword` (bcryptjs). `user_type` values are `customer` (buyer), `associate`, and `admin`; builder routes exist alongside.
- Sign-in methods:
  - Email + password (`/api/auth/login`, `/api/auth/register`).
  - **Phone OTP login:** `/api/auth/otp/send` issues a `login` challenge and `/api/auth/otp/login` consumes it, resolves the account with `findUsersByPhone`, sets the session cookie through `setAuthSessionCookie`, and returns the workspace path from `dashboardPathFor(userType)` (`lib/dashboard-path.ts`). Unknown numbers receive a non-deliverable challenge so the response does not reveal whether an account exists.
  - Buyer quick registration (`/api/auth/buyer-quick-register`) and Google/Apple social sign-in (`/api/auth/google`, `/api/auth/apple`, native via Median).
  - Legacy phone verification endpoints (`/api/otp/send`, `/api/otp/verify`, `lib/otp.ts`) remain for the older flow.
  - Verified phone-number change from the profile pages (`/api/user/phone`, `components/account/profile-phone-field.tsx`).
- **Registration** (`/api/auth/register`) requires a verified `register`-purpose OTP challenge for the submitted phone number; the buyer and associate registration forms collect and verify the code before submit.
- Account deletion: `/account/delete` page and `/api/auth/delete-account`.

### Phone OTP architecture (`lib/otp-auth/`)

- **Provider selection:** `getOtpProvider()` reads `OTP_PROVIDER` (`airtel`, `msg91`, `twilio`, or `2factor`; aliases such as `airteliq` and `twofactor` are accepted). `OTP_PROVIDER_2` is a fallback that is used only when the primary provider is missing or not fully configured, so a half-set-up provider is never selected. Each provider implements the `OtpProvider` contract in `providers/types.ts` (`name`, `managesCode`, `supportsInternational`, `assertConfigured`, `send`, optional `check` and `diagnostics`). Configuration or delivery failures surface as `OtpProviderError` with kind `config`, `delivery`, or `unsupported`.
  - `providers/airtel.ts` — Airtel IQ SMS with DLT sender, entity, and template identifiers (`AIRTEL_DLT_*`) and gateway credentials (`AIRTEL_IQ_API_ENDPOINT`, `AIRTEL_IQ_USERNAME`, `AIRTEL_IQ_PASSWORD`, `AIRTEL_IQ_CUSTOMER_ID`); the code is generated and hashed by the app. India-only. Request building lives in `providers/airtel-client.ts` and `providers/airtel-spec.ts`; `providers/airtel.test.ts` covers it.
  - `providers/msg91.ts` — MSG91 OTP widget, a client-driven provider: the browser sends and verifies the code through the widget, and the server confirms the resulting access token with `verifyMsg91AccessToken` (MSG91 `verifyAccessToken` endpoint, `MSG91_AUTHKEY`) and matches the verified identifier to the phone with `identifierMatchesPhone` and `msg91IdentifierFor`. Access tokens are stored only as hashes (`hashAccessToken`).
  - `providers/twilio.ts` — Twilio Verify (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID`); Twilio manages the code and `check()` verifies it. Supports international numbers.
  - `providers/two-factor.ts` — 2factor.in SMS (`TWOFACTOR_API_KEY`); the code is generated and hashed by the app.
- **Challenge store (`lib/otp-auth/index.ts`):** `startOtpChallenge` and `consumeOtpChallenge` persist challenges in `otp_challenges` (status `pending`, `consumed`, `superseded`, `locked`, or `failed`; `OTP_TTL_MS` of 5 minutes; codes stored only as HMAC-SHA256 hashes keyed by `OTP_SECRET` or `AUTH_SECRET`; `MAX_VERIFY_ATTEMPTS` of 5; `RESEND_COOLDOWN_MS` of 45 seconds). Verification is single-use and atomic. Rate limits live in `otp_rate_limits` (per-phone and per-IP send limits and a per-IP verification limit, each per hour; identifiers are hashed). `ensureOtpIndexes` creates TTL indexes and a partial unique index `phone_e164_unique` on `users.phone_e164`. Challenges for unknown or ineligible login numbers are marked non-deliverable so nothing is sent and verification always fails.
- **Delivery tracking:** each challenge records `delivery_state` (`REQUEST_PENDING`, `NOT_SENT`, `DELIVERED`, `DELIVERY_FAILED`, or `DELIVERY_UNKNOWN`), `correlation_id`, `error_category`, `provider_http_status`, `provider_code`, `send_duration_ms`, and, for client-driven providers, `resend_count`. `/api/auth/otp/delivery-report` (POST) accepts provider delivery reports, authenticated with `OTP_DLR_WEBHOOK_SECRET` and fail-closed when it is not configured; `parseDeliveryReport` (`lib/otp-auth/delivery-report.ts`) accepts only positively recognised final statuses. `/api/admin/otp/diagnostics` (admin GET) reports each provider's configuration status (names only, never values) and recent delivery-state counts.
- **Errors and logging:** `lib/otp-auth/errors.ts` holds `OtpErrorCode`, `OTP_MESSAGES`, `OtpError`, `otpError`, `describeProviderError`, and `otpErrorResponse` (generic client responses and `Retry-After` headers). `lib/otp-auth/log.ts` provides `logOtpEvent`, `redactSecrets`, `sanitizeLogText`, and `newCorrelationId` so provider logs never contain secrets.
- **Phone helpers (`lib/phone.ts`):** `normalizePhoneE164`, `isIndianE164`, `legacyPhoneVariants`, `legacyPhoneNumberFor`, `maskPhone`, and `SUPPORTED_COUNTRY_CODES` (tests in `lib/phone.test.ts`). `lib/otp-auth/users.ts` resolves accounts by phone (`findUsersByPhone`).
- **UI building blocks (`components/auth/`):** `useOtpChallenge` (send/verify state, resend countdown), `PhoneNumberField` (country code + number), `OtpCodeField` (6-digit input), `PhoneOtpLogin` (complete login panel), and the MSG91 widget layer `msg91-widget.ts` (`mountCaptcha`, `ensureWidgetReady`, `sendWidgetOtp`, `retryWidgetOtp`, `verifyWidgetOtp`, `WidgetError` with codes `load_failed`, `not_configured`, `rejected`, `timeout`) and `msg91-captcha.tsx` (`Msg91Captcha`). They are embedded in `components/forms/login-form.tsx` and `components/forms/associate-login-form.tsx`, used for verification in `components/forms/register-form.tsx` and `components/forms/associate-register-form.tsx`, and used by `components/account/profile-phone-field.tsx` (`ProfilePhoneField`) on the associate, agent, builder, and buyer profile pages to change a verified phone number through `/api/user/phone`.

### Middleware and response headers

- `middleware.ts` (matcher `/properties/:path*`, `/blog`, `/blog/:path*`):
  - 301 `/blog/*` → `/blogs/*` (query string dropped).
  - 301 strips query strings from property detail URLs `/properties/{residential|commercial|lands}/{slug}`.
  - 301 legacy single-segment URLs `/properties/{slug}` → `/properties/{type}/{slug}` using `/api/properties/type-lookup/[slug]` (falls back to `residential`).
  - Passes through `category`, `location`, `types`, `preview`, and `reviews` sub-routes.
  - The renamed `/properties/plots` route is served at `/properties/lands`; `next.config.mjs` `redirects()` sends `/properties/plots` and `/properties/plots/:slug` to the new paths with a permanent redirect, so old links keep working.
- `next.config.mjs` `headers()`: `no-store` caching for `/api/*`; private, `Vary: Cookie` caching for `/api/auth/*` and every workspace (`/admin`, `/associate`, `/buyer`, `/builder`, `/dashboard`); immutable one-year caching for `/banners/*` and `home-banner-*` assets; `Permissions-Policy: camera=(self), microphone=(self), geolocation=(self)` (the microphone is allowed for voice input); `outputFileTracingIncludes` bundles `assets/fonts/**/*` with the showcase brochure route.

### Feature domains

- **Public marketplace:** property search (text and voice via `/api/search/voice`, `hooks/use-voice-search.ts`), property details/previews/reviews, residential/commercial/lands/office-space listings (the Lands listing page is `/properties/lands`; the browser title and headings say "Lands"), land types (seven static pages `/land/abadi-land`, `/land/agricultural`, `/land/commercial-plot`, `/land/farmland`, `/land/industrial`, `/land/residential-plot`, `/land/vacant`, all built on `components/land/land-type-page-template.tsx`), Help Centre (`/help`, `/help/[slug]`), farms, locations and state pages, developers/projects, investments, portfolio, contact, quote, sell, services, career, pricing, and legal/agreement pages.
- **Land guides (CMS):** `/guides`, `/guides/[state]`, `/guides/[state]/[policy]` combine static state/policy data (`lib/land-guides.ts`) with published v0-cms Markdown entries (`cms.getEntries("guides")`, `cms.getEntry`). There are now **49** entries in `.v0-cms/guides/` covering Bihar, Gujarat, Haryana, Karnataka, Maharashtra, Punjab, Rajasthan, Tamil Nadu, Telangana, and Uttar Pradesh (records, registration charges, mutation, valuation, and land-use topics). Rendered with `components/guides/guide-article-card.tsx`; the Bihar state card uses `public/images/state-guides/bihar-mahabodhi.png`. Source drafts for Bihar, Gujarat, Karnataka, Punjab, Rajasthan, Tamil Nadu, and Uttar Pradesh are kept as `.docx` files in `data/`.
- **Tools:** area converter, bigha-to-acre (now with `components/tools/bigha-acre-guide.tsx`), EMI calculator, QR generator, Gurugram master plan.
- **Editorial:** blogs (`/blogs`, with `/blog` redirect and preview route), news, property auto-linking in posts (`lib/blog-auto-link.ts`, `/api/admin/blog/auto-link`), JSON-LD schema generation (`lib/schema-markup-generator.ts`, `components/seo/*`), admin-managed head tags and SEO pages.
- **Buyer workspace (`/buyer`):** inquiries, messages and replies, saved properties and server-backed favorites, saved searches, site visits (`/buyer/site-visits`), property comparison (`/compare`), profile, settings.
- **Associate workspace (`/associate`, legacy `/agent`):** dashboard, listings (create/edit with required-field validation), leads (with follow-up scheduling), site visits (`/associate/site-visits`, only requests an admin has approved), RERA requests, reviews, tickets, profile, subscription, rewards, and digital showcases. On mobile, the dashboard header and bottom navigation respect the native status bar inset (`components/dashboard/dashboard-header.tsx`, `components/dashboard/dashboard-bottom-nav.tsx`, `components/mobile/median-bridge.tsx`).
- **Builder workspace (`/builder`):** analytics, leads, messages, properties, profile, settings.
- **Admin workspace (`/admin`):** properties and review queue (bulk review, listing verification panel), site visit review (`/admin/site-visits`), audit logs (`/admin/audit-logs`), role-based permissions, categories, amenities, facilities, locations, states, developers, blog/news, homepage sections, head tags, SEO, import/export, users, associates/agents (credits, subscription, analytics), payments, leads (assign/notes), contacts, quotes, messages, reviews, tickets (reply), RERA requests, subscription plans, reward center (manual + automatic tasks, redemptions), welcome benefit settings, and showcase management with a per-showcase detail page.
- **Subscriptions and paid plans:** `lib/agent-subscriptions.ts` manages plans, subscriptions, credit lots, quota transactions, payments, and admin activity (collections in `SUBSCRIPTION_COLLECTIONS`: `subscription_plans`, `agent_subscriptions`, `agent_credit_lots`, `agent_quota_transactions`, `agent_subscription_payments`, `admin_activity_logs`). Public plan catalog: `/api/subscription/plans` (seven-tier catalog in `lib/subscription-plan-catalog.ts`: `free`, `basic`, `standard`, `professional`, `premium`, `business`, `enterprise`; legacy codes `starter`, `growth`, `pro` are still recognized), rendered by `components/pricing/showcase-plans.tsx`.
- **Razorpay checkout and webhook:** `/api/agent/subscription/checkout` creates a server-priced Razorpay order for a paid plan; `/api/agent/subscription/checkout/verify` verifies the checkout signature, re-fetches the captured payment, checks it matches the stored order, and activates the plan through `fulfillRazorpaySubscriptionPayment` (`lib/razorpay-fulfillment.ts`). `/api/webhooks/razorpay` (Node runtime) verifies the webhook signature, de-duplicates events in `razorpay_webhook_events` (unique `event_id`), handles `payment.authorized`, `payment.captured`, and `payment.failed`, and reuses the same fulfillment function for captured payments. Requires `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. See `PAYMENT_PROCESS.md` for the full flow.
- **Admin payment history :** `/admin/payments` (`components/admin/payment-management-page.tsx`) reads `/api/admin/payments`, a filtered and paginated view over subscription payments joined with associate details.
- **Digital showcases:** associates spend showcase credits to publish a single-listing microsite at `/showcase/[slug]` (`lib/digital-showcases.ts` → `getPublicShowcase`, `listingIsPublic`). Downloadable PDF brochure (`/api/showcase/[slug]/brochure`, Node runtime) and QR code PNG (`/api/showcase/[slug]/qr`). Associates manage them in `components/associate/digital-showcases-panel.tsx` via `/api/associate/showcases`; admins audit and toggle settings in `/admin/showcases` (`components/admin/showcase-management-page.tsx`, `/api/admin/showcases`, audit reason required). `/admin/showcases/[id]` shows a single showcase with its events and internal notes (`components/admin/showcase-internal-note-form.tsx`). Collections: `digital_showcases` (unique `listing_id` and `slug`), `showcase_credit_transactions` (idempotency key), `showcase_site_settings`. The public page is styled with scoped fonts and CSS (`app/showcase/[slug]/layout.tsx`, `showcase.css`), a gallery lightbox (`components/showcase/showcase-gallery.tsx`), GSAP motion (`showcase-motion.tsx`) and a verified enquiry panel (`showcase-enquiry.tsx`) that posts to `/api/enquiries/verified`; the brochure PDF uses Manrope and Playfair Display from `assets/fonts/`. Showcase cost, approval, and eligibility are admin-configurable, and the agent phone number is no longer exposed in public showcase data.
- **Verified enquiries:** `/api/enquiries/verified` accepts an enquiry only after phone OTP verification (OTP purpose `enquiry`), then writes to `enquiries`, `leads`, and related collections; the shared form is `components/enquiry/verified-enquiry-form.tsx`.
- **Invoices:** `lib/invoices.ts` issues numbered GST invoices for verified plan payments (`issueInvoiceForPayment`, `computeInvoiceTax`, `renderInvoicePdf`; collections in `INVOICE_COLLECTIONS`). Admins configure the company/GST profile in `/admin/invoice-settings` (`/api/admin/invoice-settings`) and browse or download invoices in `/admin/payments` and `/api/admin/invoices`; associates list and download their own through `/api/agent/subscription/invoices` (`components/associate/agent-invoice-list.tsx`).
- **Help Centre:** role-aware articles at `/help` and `/help/[slug]` (`components/help/help-center.tsx`), seeded from `lib/help-content.ts` and merged with admin-managed overrides in the `help_articles` collection (`lib/help-articles.ts`, `/admin/help-articles`, `/api/admin/help-articles`); contextual links use `components/help/help-link.tsx`.
- **Voice input in forms:** `components/forms/voice-input-button.tsx` adds speech-to-text to property wizard fields, with a single-language notice and unit-aware price per unit.
- **Rewards:** manual reward tasks/submissions/redemptions (`lib/reward-system.ts`) and automatic rewards (`lib/automatic-rewards.ts`, task keys `profile_complete`, `profile_photo`, `verify_mobile`, `rera_approved`, `first_listing_approved`) credited by events.
- **Welcome benefit:** admin-configurable sign-up benefit for new associates (`/admin/rewards/welcome-benefit`, `/api/admin/welcome-benefit-settings`, collection `welcome_benefit_settings`: enabled flag, photo requirement, 1–365 day validity), applied at registration (`/api/auth/register`, `components/forms/associate-register-form.tsx`) and announced by `components/associate/welcome-benefit-dialog.tsx`.
- **In-app notifications:** `lib/notifications.ts` (`createUserNotification`, `notifyRoleUsers`, `ensureNotificationIndexes`, collection `notifications`) is called from property, review, enquiry, message, subscription, and reward flows. `/api/notifications` (GET list, PATCH mark-all) and `/api/notifications/[id]` (PATCH one) back `components/mobile/median-notification-center.tsx`.
- **Mobile app shell (Median):** platform detection (`detectPlatform`, `useAppPlatform`, `isMedianUserAgent`), native header/home/property feed/popular locations, promo carousel, pull-to-refresh, Android download prompt, OneSignal push, status-bar inset handling, and offline handling: `/offline` page, `components/mobile/offline-connection-screen.tsx`, and `components/mobile/connectivity-recovery-controller.tsx`, which probe `/api/health` to recover. Deep-link files served by `/api/well-known/apple-app-site-association` and `/api/well-known/assetlinks`.
- **Operations:** `/api/health` liveness probe, `/api/upload` and `/api/imagekit-auth` uploads, `/api/reports`, admin import/export with validation and samples (`lib/import-export.ts`), slug regeneration (`/api/admin/properties/regenerate-slugs`), `test-db-connection.ts`, and maintenance scripts in `scripts/`.
- **SEO/PWA:** `app/robots.ts`, `app/manifest.ts`, `llms.txt`, `site-map` page, Google site verification HTML files (now two), breadcrumb/FAQ/real-estate JSON-LD.
- **Localization:** `components/i18n/language-provider.tsx` (`LanguageProvider`, `useLanguage`) is mounted in `app/layout.tsx`, stores the choice in the `l2l_lang_v2` cookie, and supports `en` and `hi`. `components/i18n/language-toggle.tsx` (`LanguageToggle`, `LanguageIconButton`, `LanguageFloatingButton`) is used in `components/layout/mega-menu-header.tsx` and `components/mobile/median-app-header.tsx`. The engine is in `lib/i18n/`: `google-translate.ts` (`translatePageTo`), `page-translator.ts` (`startPageTranslation`), `hindi-typing.ts` (`startHindiTyping`), `google-api.ts` (`translateTexts`, `transliterateToHindi`), and `shared.ts`. `lib/slug.ts` (`romanizeDevanagari`, `slugifyLatin`, `slugFromTextSync`, `toEnglishSlug`) builds English slugs from Devanagari text.
- **Toasts:** `lib/notify.ts` exports `notify` (kinds `success`, `error`, `warning`, `info`) and is used by admin and associate pages; the `components/ui/toast.tsx` and `components/ui/toaster.tsx` primitives were removed.
- **Profile phone change and avatar:** `ProfilePhoneField` verifies a new number with an OTP challenge before calling `/api/user/phone` (POST, session required). `components/ui/profile-trigger.tsx` (`ProfileTrigger`) shows the profile picture in `components/dashboard/dashboard-header.tsx` and `components/mobile/median-app-header.tsx`; the admin, associate, buyer, builder, and dashboard layouts pass `profilePicture` through `DashboardLayoutWrapper`.
- **Dashboard stats:** `/api/admin/dashboard-stats` and `/api/associate/dashboard-stats` (GET) serve the aggregate counts shown on the admin and associate dashboards.
- **Home page sections:** `components/sections/category-chips.tsx` and `components/sections/trust-highlights.tsx` are rendered by `app/page.tsx`; the hero banner is `public/images/hero-farmland-banner.png`.
- **Site visits (admin-reviewed):** `lib/site-visits.ts` (collection `site_visits`) owns booking rules and the status machine. Statuses are `pending_review`, `requested`, `confirmed`, `rescheduled`, `cancelled`, `completed`, and `rejected`; `resolveTransition` validates the actions `approve`, `reject`, `confirm`, `propose`, `accept`, `cancel`, and `complete`. Slots are hourly between 10:00 and 17:00 (14:00 excluded), at least 12 hours ahead and at most 30 days out, served by `/api/site-visits/slots`; active statuses hold the slot under a unique double-booking index. A buyer books with `components/site-visits/book-visit-dialog.tsx` (`/api/buyer/site-visits`); a new request starts in `pending_review` and goes to administrators first. Admins decide in `/admin/site-visits` (`components/site-visits/admin-site-visits.tsx`, `/api/admin/site-visits`, `/api/admin/site-visits/[id]`; permissions `visits.view` and `visits.manage`). Only approved requests become visible to the owning associate (`/associate/site-visits`, `/api/associate/site-visits`), and both parties act through `/api/site-visits/[id]`. Lists are rendered by `components/site-visits/visits-list.tsx`.
- **Property comparison:** `/compare` (`components/property/compare-view.tsx`) reads `/api/properties/compare` (`lib/property-compare.ts`); selection state lives in `hooks/use-compare.ts` with `components/property/compare-toggle.tsx` on detail pages and the `components/property/compare-tray.tsx` selection tray. The compare toggle keeps its icon visible in the selected state.
- **Favourites and saved searches:** favourites are stored server-side (`lib/favorites.ts`, collection `buyer_favorites`, `/api/buyer/favorites`, `/api/buyer/favorites/[propertyId]`, `hooks/use-favorites.ts`) with guest favourites kept in `lib/favorites-local.ts` and merged on login; `components/favorites/saved-properties-view.tsx` renders them. Saved searches (`lib/saved-searches.ts`, collections `saved_searches` and `saved_search_alerts`, `/api/buyer/saved-searches`, `/api/buyer/saved-searches/[id]`) send deduplicated new-listing alerts that read the `listings` collection.
- **Push notifications:** `lib/push.ts` delivers OneSignal push (`ONESIGNAL_APP_ID`, `ONESIGNAL_REST_API_KEY`); `components/mobile/push-identity-sync.tsx` links the signed-in user to the device, `lib/push-click.ts` with `components/mobile/push-click-router.tsx` routes notification clicks to safe in-app destinations, and `/api/user/notification-preferences` stores per-user preferences. Subscription expiry reminders use the same delivery path.
- **Scheduled jobs:** `vercel.json` registers two crons: `/api/cron/subscription-expiry` (`30 4 * * *`) and `/api/cron/lead-followups` (`0 4 * * *`). Both authorize with `CRON_SECRET` through `lib/cron-auth.ts` (`isAuthorizedCronRequest`).
- **Lead follow-ups:** `lib/lead-followups.ts` adds follow-up scheduling, outcomes, and queue filters for associate leads, with reminders sent by the `lead-followups` cron.
- **Admin permissions, audit log, and bulk actions:** `lib/admin-permissions.ts` defines 22 permissions (`properties.*`, `users.*`, `leads.*`, `visits.*`, `payments.view`, `invoices.manage`, `subscriptions.manage`, `credits.adjust`, `showcases.manage`, `cms.manage`, `seo.manage`, `help.manage`, `settings.manage`, `audit.view`, `roles.manage`) mapped to six roles (`super_admin`, `content_editor`, `support_staff`, `finance_manager`, `listing_reviewer`, `lead_manager`). `requireAdminApi(permission)` in `lib/api-auth.ts` guards admin API routes; roles are changed through `/api/admin/users/[id]/role`. Admin actions are recorded by `lib/admin-audit.ts` and read in `/admin/audit-logs` (`/api/admin/audit-logs`). Bulk actions (`lib/admin-bulk.ts`): `/api/admin/properties/bulk-review`, `/api/admin/leads/bulk-assign`, and `/api/admin/reward-redemptions/bulk`.
- **Land records and listing verification:** `lib/land-records.ts` validates land-record fields, assigns verification levels, and sanitizes what public pages may show; `components/property/verification-badge.tsx` displays the level, `components/admin/listing-verification-panel.tsx` with `/api/admin/properties/[id]/verification` lets admins set it, and `lib/listing-review-effects.ts` applies review side effects. The unverified-property section on the property detail page is currently hidden.
- **Security hardening:** `lib/rate-limit.ts` (collection `api_rate_limits`, presets, `RATE_LIMIT_DISABLED` switch) throttles sensitive endpoints including subscription checkout; `lib/head-tag-validation.ts` and `lib/head-tag-activity.ts` validate and log head-tag edits, whose admin API now uses the shared admin guard; subscription payment fulfillment was hardened for paid orders.
- **Associate cards:** `components/associate/associate-card.tsx` (farmland header from `public/images/associate-card-farmland.webp`, wave divider, stat tiles) is shared by `/find-associate` and `/find-agent`.
- **Tests:** Vitest (`vitest.config.ts`, `pnpm test` runs `vitest run`) covers 17 suites: `lib/admin-audit.test.ts`, `lib/admin-permissions.test.ts`, `lib/cron-auth.test.ts`, `lib/favorites.test.ts`, `lib/head-tag-validation.test.ts`, `lib/land-records.test.ts`, `lib/lead-followups.test.ts`, `lib/link-validator.test.ts`, `lib/otp-auth/providers/airtel.test.ts`, `lib/phone.test.ts`, `lib/property-compare.test.ts`, `lib/push-click.test.ts`, `lib/push.test.ts`, `lib/rate-limit.test.ts`, `lib/saved-searches.test.ts`, `lib/site-visits.test.ts`, `lib/subscription-plan-catalog.test.ts`.

## Changes since the previous revision (2026-12-29)

- **74** tracked files added, **3** renamed (`app/properties/plots/page.tsx`, `app/properties/plots/[slug]/page.tsx`, and `app/properties/plots/[slug]/loading.tsx` moved to `app/properties/lands/`) and **0** removed; **146** existing files modified. Tracked files went from 1,099 to 1,173. All rows were refreshed (sizes, line counts, imports, exports, function signatures, and line numbers).
- Page routes: 193 → 197 (the previous table also held one row with no file behind it, which was dropped). Added: `/admin/audit-logs`, `/admin/site-visits`, `/associate/site-visits`, `/buyer/site-visits`, `/compare`. Renamed: `/properties/plots` and `/properties/plots/[slug]` are now `/properties/lands` and `/properties/lands/[slug]`. API route files: 169 → 189 (added: `/api/admin/audit-logs`, `/api/admin/leads/bulk-assign`, `/api/admin/properties/[id]/verification`, `/api/admin/properties/bulk-review`, `/api/admin/reward-redemptions/bulk`, `/api/admin/site-visits`, `/api/admin/site-visits/[id]`, `/api/admin/users/[id]/role`, `/api/associate/site-visits`, `/api/buyer/favorites`, `/api/buyer/favorites/[propertyId]`, `/api/buyer/saved-searches`, `/api/buyer/saved-searches/[id]`, `/api/buyer/site-visits`, `/api/cron/lead-followups`, `/api/cron/subscription-expiry`, `/api/properties/compare`, `/api/site-visits/[id]`, `/api/site-visits/slots`, `/api/user/notification-preferences`).
- New in this revision:
  - **Site visits go through admin review first**: a booking starts as `pending_review`, administrators approve or reject it in `/admin/site-visits` (new `visits.manage` permission), and only approved requests reach the associate who owns the property.
  - **Lands route rename**: `/properties/plots` → `/properties/lands`, with the page title and visible "Land & Plots" text changed to "Lands", the type slug updated in `lib/utils.ts`, `middleware.ts`, and the property detail page, and permanent redirects from the old URLs in `next.config.mjs`.
  - **Property detail page**: the compare toggle icon no longer turns white and disappears when selected, and the unverified-property section is hidden for now.
  - **Property comparison** (`/compare`, selection tray, compare toggles, `/api/properties/compare`), **server-backed favourites** with guest merge, and **saved searches** with deduplicated alerts.
  - **Land records and verification levels** with a public badge, an admin verification panel, and sanitized public detail pages.
  - **Admin platform**: role-based permissions enforced on admin API routes, audit logging and an audit-log viewer, bulk review, bulk lead assignment, bulk reward redemptions, and role management.
  - **Push notifications**, push click routing, notification preferences, **lead follow-ups**, and two scheduled crons (`vercel.json`).
  - **Security hardening**: shared admin guard, head-tag validation, API rate limiting, and hardened paid-subscription fulfillment.
  - **Associate cards** redesigned with a farmland header, wave divider, and stat tiles, shared by `/find-associate` and `/find-agent`.
- MongoDB collections referenced by string literal: none added or removed (46). Collections reached through constants are new: `site_visits`, `buyer_favorites`, `saved_searches`, `saved_search_alerts`, and `api_rate_limits`. Environment variables: added `CRON_SECRET`, `ONESIGNAL_APP_ID`, `ONESIGNAL_REST_API_KEY`, `RATE_LIMIT_DISABLED`, and `apiKey` (39 → 44).

| Added file | Role |
|---|---|
| `app/admin/audit-logs/page.tsx` | Next.js App Router page and route implementation |
| `app/admin/site-visits/page.tsx` | Next.js App Router page and route implementation |
| `app/api/admin/audit-logs/route.ts` | Next.js App Router API route handler |
| `app/api/admin/leads/bulk-assign/route.ts` | Next.js App Router API route handler |
| `app/api/admin/properties/[id]/verification/route.ts` | Next.js App Router API route handler |
| `app/api/admin/properties/bulk-review/route.ts` | Next.js App Router API route handler |
| `app/api/admin/reward-redemptions/bulk/route.ts` | Next.js App Router API route handler |
| `app/api/admin/site-visits/[id]/route.ts` | Next.js App Router API route handler |
| `app/api/admin/site-visits/route.ts` | Next.js App Router API route handler |
| `app/api/admin/users/[id]/role/route.ts` | Next.js App Router API route handler |
| `app/api/associate/site-visits/route.ts` | Next.js App Router API route handler |
| `app/api/buyer/favorites/[propertyId]/route.ts` | Next.js App Router API route handler |
| `app/api/buyer/favorites/route.ts` | Next.js App Router API route handler |
| `app/api/buyer/saved-searches/[id]/route.ts` | Next.js App Router API route handler |
| `app/api/buyer/saved-searches/route.ts` | Next.js App Router API route handler |
| `app/api/buyer/site-visits/route.ts` | Next.js App Router API route handler |
| `app/api/cron/lead-followups/route.ts` | Next.js App Router API route handler |
| `app/api/cron/subscription-expiry/route.ts` | Next.js App Router API route handler |
| `app/api/properties/compare/route.ts` | Next.js App Router API route handler |
| `app/api/site-visits/[id]/route.ts` | Next.js App Router API route handler |
| `app/api/site-visits/slots/route.ts` | Next.js App Router API route handler |
| `app/api/user/notification-preferences/route.ts` | Next.js App Router API route handler |
| `app/associate/site-visits/page.tsx` | Next.js App Router page and route implementation |
| `app/buyer/site-visits/page.tsx` | Next.js App Router page and route implementation |
| `app/compare/page.tsx` | Next.js App Router page and route implementation |
| `app/properties/lands/layout.tsx` | Next.js App Router layout and route metadata |
| `components/admin/listing-verification-panel.tsx` | Reusable UI or feature component |
| `components/associate/associate-card.tsx` | Reusable UI or feature component |
| `components/favorites/saved-properties-view.tsx` | Reusable UI or feature component |
| `components/mobile/push-click-router.tsx` | Reusable UI or feature component |
| `components/mobile/push-identity-sync.tsx` | Reusable UI or feature component |
| `components/property/compare-toggle.tsx` | Reusable UI or feature component |
| `components/property/compare-tray.tsx` | Reusable UI or feature component |
| `components/property/compare-view.tsx` | Reusable UI or feature component |
| `components/property/verification-badge.tsx` | Reusable UI or feature component |
| `components/site-visits/admin-site-visits.tsx` | Reusable UI or feature component |
| `components/site-visits/book-visit-dialog.tsx` | Reusable UI or feature component |
| `components/site-visits/visits-list.tsx` | Reusable UI or feature component |
| `hooks/use-compare.ts` | Reusable React hook |
| `hooks/use-favorites.ts` | Reusable React hook |
| `lib/admin-audit.test.ts` | Shared server, data, validation, or utility module |
| `lib/admin-audit.ts` | Shared server, data, validation, or utility module |
| `lib/admin-bulk.ts` | Shared server, data, validation, or utility module |
| `lib/admin-permissions.test.ts` | Shared server, data, validation, or utility module |
| `lib/admin-permissions.ts` | Shared server, data, validation, or utility module |
| `lib/api-auth.ts` | Shared server, data, validation, or utility module |
| `lib/cron-auth.test.ts` | Shared server, data, validation, or utility module |
| `lib/cron-auth.ts` | Shared server, data, validation, or utility module |
| `lib/favorites-local.ts` | Shared server, data, validation, or utility module |
| `lib/favorites.test.ts` | Shared server, data, validation, or utility module |
| `lib/favorites.ts` | Shared server, data, validation, or utility module |
| `lib/head-tag-activity.ts` | Shared server, data, validation, or utility module |
| `lib/head-tag-validation.test.ts` | Shared server, data, validation, or utility module |
| `lib/head-tag-validation.ts` | Shared server, data, validation, or utility module |
| `lib/land-records.test.ts` | Shared server, data, validation, or utility module |
| `lib/land-records.ts` | Shared server, data, validation, or utility module |
| `lib/lead-followups.test.ts` | Shared server, data, validation, or utility module |
| `lib/lead-followups.ts` | Shared server, data, validation, or utility module |
| `lib/listing-review-effects.ts` | Shared server, data, validation, or utility module |
| `lib/property-compare.test.ts` | Shared server, data, validation, or utility module |
| `lib/property-compare.ts` | Shared server, data, validation, or utility module |
| `lib/push-click.test.ts` | Shared server, data, validation, or utility module |
| `lib/push-click.ts` | Shared server, data, validation, or utility module |
| `lib/push.test.ts` | Shared server, data, validation, or utility module |
| `lib/push.ts` | Shared server, data, validation, or utility module |
| `lib/rate-limit.test.ts` | Shared server, data, validation, or utility module |
| `lib/rate-limit.ts` | Shared server, data, validation, or utility module |
| `lib/saved-searches.test.ts` | Shared server, data, validation, or utility module |
| `lib/saved-searches.ts` | Shared server, data, validation, or utility module |
| `lib/site-visits.test.ts` | Shared server, data, validation, or utility module |
| `lib/site-visits.ts` | Shared server, data, validation, or utility module |
| `lib/subscription-plan-catalog.test.ts` | Shared server, data, validation, or utility module |
| `public/images/associate-card-farmland.webp` | Publicly served asset or browser script |
| `vercel.json` |  |

## Page route index


Every `page.tsx` under `app/`, mapped to its URL. **Rendering** is `client` when the file starts with `"use client"`, otherwise a Server Component. **Metadata** shows whether the page itself exports `metadata` or `generateMetadata` (a parent layout may also supply metadata). ★ marks routes added since the previous revision.

| URL | File | Rendering | Metadata |
|---|---|---|---|
| `/` | `app/page.tsx` | server | — |
| `/[slug]` | `app/[slug]/page.tsx` | client | — |
| `/about` | `app/about/page.tsx` | server | metadata |
| `/account/delete` | `app/account/delete/page.tsx` | server | metadata |
| `/admin` | `app/admin/page.tsx` | server | — |
| `/admin/agents` | `app/admin/agents/page.tsx` | server | metadata |
| `/admin/agents/[id]` | `app/admin/agents/[id]/page.tsx` | server | metadata |
| `/admin/amenities` | `app/admin/amenities/page.tsx` | client | — |
| `/admin/amenities/[id]/edit` | `app/admin/amenities/[id]/edit/page.tsx` | client | — |
| `/admin/amenities/new` | `app/admin/amenities/new/page.tsx` | client | — |
| `/admin/audit-logs` ★ | `app/admin/audit-logs/page.tsx` | client | — |
| `/admin/blog` | `app/admin/blog/page.tsx` | server | metadata |
| `/admin/blog/[id]/edit` | `app/admin/blog/[id]/edit/page.tsx` | server | metadata |
| `/admin/blog/new` | `app/admin/blog/new/page.tsx` | server | metadata |
| `/admin/categories` | `app/admin/categories/page.tsx` | client | — |
| `/admin/categories/[id]/edit` | `app/admin/categories/[id]/edit/page.tsx` | client | — |
| `/admin/categories/new` | `app/admin/categories/new/page.tsx` | client | — |
| `/admin/contacts` | `app/admin/contacts/page.tsx` | server | metadata |
| `/admin/dashboard` | `app/admin/dashboard/page.tsx` | client | — |
| `/admin/developers` | `app/admin/developers/page.tsx` | client | — |
| `/admin/developers/[id]/edit` | `app/admin/developers/[id]/edit/page.tsx` | client | — |
| `/admin/developers/new` | `app/admin/developers/new/page.tsx` | client | — |
| `/admin/facilities` | `app/admin/facilities/page.tsx` | client | — |
| `/admin/facilities/[id]/edit` | `app/admin/facilities/[id]/edit/page.tsx` | client | — |
| `/admin/facilities/new` | `app/admin/facilities/new/page.tsx` | client | — |
| `/admin/head-tags` | `app/admin/head-tags/page.tsx` | client | — |
| `/admin/help-articles` | `app/admin/help-articles/page.tsx` | server | metadata |
| `/admin/homepage-sections` | `app/admin/homepage-sections/page.tsx` | client | — |
| `/admin/homepage-sections/[id]` | `app/admin/homepage-sections/[id]/page.tsx` | server | — |
| `/admin/import-export` | `app/admin/import-export/page.tsx` | client | — |
| `/admin/invoice-settings` | `app/admin/invoice-settings/page.tsx` | server | metadata |
| `/admin/leads` | `app/admin/leads/page.tsx` | server | metadata |
| `/admin/locations` | `app/admin/locations/page.tsx` | client | — |
| `/admin/locations/[id]/edit` | `app/admin/locations/[id]/edit/page.tsx` | client | — |
| `/admin/locations/new` | `app/admin/locations/new/page.tsx` | client | — |
| `/admin/login` | `app/admin/login/page.tsx` | server | metadata |
| `/admin/messages` | `app/admin/messages/page.tsx` | server | metadata |
| `/admin/payments` | `app/admin/payments/page.tsx` | server | metadata |
| `/admin/properties` | `app/admin/properties/page.tsx` | client | — |
| `/admin/properties/[id]/edit` | `app/admin/properties/[id]/edit/page.tsx` | client | — |
| `/admin/properties/new` | `app/admin/properties/new/page.tsx` | client | — |
| `/admin/properties/review` | `app/admin/properties/review/page.tsx` | client | — |
| `/admin/quotes` | `app/admin/quotes/page.tsx` | server | metadata |
| `/admin/register` | `app/admin/register/page.tsx` | server | metadata |
| `/admin/rera-requests` | `app/admin/rera-requests/page.tsx` | client | — |
| `/admin/rera-requests/[id]` | `app/admin/rera-requests/[id]/page.tsx` | client | — |
| `/admin/reviews` | `app/admin/reviews/page.tsx` | client | — |
| `/admin/reward-center` | `app/admin/reward-center/page.tsx` | client | — |
| `/admin/reward-center/automatic` | `app/admin/reward-center/automatic/page.tsx` | client | — |
| `/admin/rewards` | `app/admin/rewards/page.tsx` | client | — |
| `/admin/rewards/welcome-benefit` | `app/admin/rewards/welcome-benefit/page.tsx` | client | — |
| `/admin/seo` | `app/admin/seo/page.tsx` | client | — |
| `/admin/seo/pages/[id]/edit` | `app/admin/seo/pages/[id]/edit/page.tsx` | client | — |
| `/admin/seo/pages/new` | `app/admin/seo/pages/new/page.tsx` | client | — |
| `/admin/showcases` | `app/admin/showcases/page.tsx` | server | — |
| `/admin/showcases/[id]` | `app/admin/showcases/[id]/page.tsx` | server | — |
| `/admin/site-visits` ★ | `app/admin/site-visits/page.tsx` | server | — |
| `/admin/states` | `app/admin/states/page.tsx` | client | — |
| `/admin/states/[id]/edit` | `app/admin/states/[id]/edit/page.tsx` | client | — |
| `/admin/states/new` | `app/admin/states/new/page.tsx` | client | — |
| `/admin/subscription-plans` | `app/admin/subscription-plans/page.tsx` | server | metadata |
| `/admin/tickets` | `app/admin/tickets/page.tsx` | client | — |
| `/admin/tickets/[id]` | `app/admin/tickets/[id]/page.tsx` | client | — |
| `/admin/tickets/[id]/reply` | `app/admin/tickets/[id]/reply/page.tsx` | client | — |
| `/admin/users` | `app/admin/users/page.tsx` | client | — |
| `/agent/dashboard` | `app/agent/dashboard/page.tsx` | client | — |
| `/agent/leads` | `app/agent/leads/page.tsx` | server | metadata |
| `/agent/login` | `app/agent/login/page.tsx` | server | metadata |
| `/agent/profile` | `app/agent/profile/page.tsx` | client | — |
| `/agent/properties` | `app/agent/properties/page.tsx` | client | — |
| `/agent/properties/[id]/edit` | `app/agent/properties/[id]/edit/page.tsx` | client | — |
| `/agent/properties/new` | `app/agent/properties/new/page.tsx` | client | — |
| `/agent/register` | `app/agent/register/page.tsx` | server | metadata |
| `/agent/rera` | `app/agent/rera/page.tsx` | client | — |
| `/agent/rera/[id]` | `app/agent/rera/[id]/page.tsx` | client | — |
| `/agent/rera/new` | `app/agent/rera/new/page.tsx` | client | — |
| `/agent/reviews` | `app/agent/reviews/page.tsx` | client | — |
| `/agent/subscription` | `app/agent/subscription/page.tsx` | server | metadata |
| `/agent/tickets` | `app/agent/tickets/page.tsx` | client | — |
| `/agent/tickets/[id]` | `app/agent/tickets/[id]/page.tsx` | client | — |
| `/agreements/buyer-advisory` | `app/agreements/buyer-advisory/page.tsx` | server | metadata |
| `/agreements/channel-partner` | `app/agreements/channel-partner/page.tsx` | server | metadata |
| `/agreements/enquiry-form-terms` | `app/agreements/enquiry-form-terms/page.tsx` | server | metadata |
| `/agreements/seller-mandate` | `app/agreements/seller-mandate/page.tsx` | server | metadata |
| `/area-converter` | `app/area-converter/page.tsx` | client | — |
| `/associate/dashboard` | `app/associate/dashboard/page.tsx` | client | — |
| `/associate/leads` | `app/associate/leads/page.tsx` | server | metadata |
| `/associate/login` | `app/associate/login/page.tsx` | server | metadata |
| `/associate/profile` | `app/associate/profile/page.tsx` | client | — |
| `/associate/properties` | `app/associate/properties/page.tsx` | client | — |
| `/associate/properties/[id]/edit` | `app/associate/properties/[id]/edit/page.tsx` | client | — |
| `/associate/properties/new` | `app/associate/properties/new/page.tsx` | client | — |
| `/associate/register` | `app/associate/register/page.tsx` | server | metadata |
| `/associate/rera` | `app/associate/rera/page.tsx` | client | — |
| `/associate/rera/[id]` | `app/associate/rera/[id]/page.tsx` | client | — |
| `/associate/rera/new` | `app/associate/rera/new/page.tsx` | client | — |
| `/associate/reviews` | `app/associate/reviews/page.tsx` | client | — |
| `/associate/rewards` | `app/associate/rewards/page.tsx` | client | — |
| `/associate/site-visits` ★ | `app/associate/site-visits/page.tsx` | server | metadata |
| `/associate/subscription` | `app/associate/subscription/page.tsx` | server | metadata |
| `/associate/tickets` | `app/associate/tickets/page.tsx` | client | — |
| `/associate/tickets/[id]` | `app/associate/tickets/[id]/page.tsx` | client | — |
| `/auth/login` | `app/auth/login/page.tsx` | server | metadata |
| `/auth/register` | `app/auth/register/page.tsx` | server | metadata |
| `/bigha-to-acre` | `app/bigha-to-acre/page.tsx` | server | metadata |
| `/blog` | `app/blog/page.tsx` | server | metadata |
| `/blog/[slug]` | `app/blog/[slug]/page.tsx` | server | metadata |
| `/blog/preview/[slug]` | `app/blog/preview/[slug]/page.tsx` | server | — |
| `/blogs` | `app/blogs/page.tsx` | server | metadata |
| `/blogs/[slug]` | `app/blogs/[slug]/page.tsx` | server | metadata |
| `/builder` | `app/builder/page.tsx` | client | — |
| `/builder/analytics` | `app/builder/analytics/page.tsx` | client | — |
| `/builder/leads` | `app/builder/leads/page.tsx` | client | — |
| `/builder/messages` | `app/builder/messages/page.tsx` | client | — |
| `/builder/profile` | `app/builder/profile/page.tsx` | client | — |
| `/builder/properties` | `app/builder/properties/page.tsx` | client | — |
| `/builder/settings` | `app/builder/settings/page.tsx` | client | — |
| `/buy` | `app/buy/page.tsx` | server | — |
| `/buyer` | `app/buyer/page.tsx` | server | — |
| `/buyer/inquiries` | `app/buyer/inquiries/page.tsx` | client | — |
| `/buyer/messages` | `app/buyer/messages/page.tsx` | client | — |
| `/buyer/profile` | `app/buyer/profile/page.tsx` | client | — |
| `/buyer/saved-properties` | `app/buyer/saved-properties/page.tsx` | server | — |
| `/buyer/settings` | `app/buyer/settings/page.tsx` | client | — |
| `/buyer/site-visits` ★ | `app/buyer/site-visits/page.tsx` | server | metadata |
| `/career` | `app/career/page.tsx` | server | metadata |
| `/compare` ★ | `app/compare/page.tsx` | server | metadata |
| `/contact` | `app/contact/page.tsx` | server | metadata |
| `/cookie-policy` | `app/cookie-policy/page.tsx` | server | metadata |
| `/dashboard` | `app/dashboard/page.tsx` | server | — |
| `/developer/[slug]` | `app/developer/[slug]/page.tsx` | client | — |
| `/developers` | `app/developers/page.tsx` | client | — |
| `/disclaimer` | `app/disclaimer/page.tsx` | server | metadata |
| `/farms` | `app/farms/page.tsx` | client | — |
| `/favorites` | `app/favorites/page.tsx` | server | metadata |
| `/find-agent` | `app/find-agent/page.tsx` | client | — |
| `/find-associate` | `app/find-associate/page.tsx` | client | — |
| `/grievance-redressal` | `app/grievance-redressal/page.tsx` | server | metadata |
| `/guides` | `app/guides/page.tsx` | server | metadata |
| `/guides/[state]` | `app/guides/[state]/page.tsx` | server | metadata |
| `/guides/[state]/[policy]` | `app/guides/[state]/[policy]/page.tsx` | server | metadata |
| `/gurugram-master-plan` | `app/gurugram-master-plan/page.tsx` | server | metadata |
| `/help` | `app/help/page.tsx` | server | — |
| `/help/[slug]` | `app/help/[slug]/page.tsx` | server | — |
| `/how-it-works` | `app/how-it-works/page.tsx` | server | metadata |
| `/investments` | `app/investments/page.tsx` | client | — |
| `/land/abadi-land` | `app/land/abadi-land/page.tsx` | server | metadata |
| `/land/agricultural` | `app/land/agricultural/page.tsx` | server | metadata |
| `/land/commercial-plot` | `app/land/commercial-plot/page.tsx` | server | metadata |
| `/land/farmland` | `app/land/farmland/page.tsx` | server | metadata |
| `/land/industrial` | `app/land/industrial/page.tsx` | server | metadata |
| `/land/residential-plot` | `app/land/residential-plot/page.tsx` | server | metadata |
| `/land/vacant` | `app/land/vacant/page.tsx` | server | metadata |
| `/location/[slug]` | `app/location/[slug]/page.tsx` | client | — |
| `/messages` | `app/messages/page.tsx` | client | — |
| `/news` | `app/news/page.tsx` | client | — |
| `/news/[slug]` | `app/news/[slug]/page.tsx` | client | — |
| `/office-space` | `app/office-space/page.tsx` | client | — |
| `/office-space/[slug]` | `app/office-space/[slug]/page.tsx` | server | metadata |
| `/offline` | `app/offline/page.tsx` | server | — |
| `/portfolio` | `app/portfolio/page.tsx` | server | metadata |
| `/pricing` | `app/pricing/page.tsx` | server | metadata |
| `/privacy-policy` | `app/privacy-policy/page.tsx` | server | metadata |
| `/properties` | `app/properties/page.tsx` | client | — |
| `/properties/[id]` | `app/properties/[id]/page.tsx` | server | metadata |
| `/properties/[id]/preview` | `app/properties/[id]/preview/page.tsx` | client | — |
| `/properties/[id]/reviews` | `app/properties/[id]/reviews/page.tsx` | client | — |
| `/properties/category/[category]` | `app/properties/category/[category]/page.tsx` | client | — |
| `/properties/commercial` | `app/properties/commercial/page.tsx` | client | — |
| `/properties/commercial/[slug]` | `app/properties/commercial/[slug]/page.tsx` | server | metadata |
| `/properties/lands` | `app/properties/lands/page.tsx` | client | — |
| `/properties/lands/[slug]` | `app/properties/lands/[slug]/page.tsx` | server | metadata |
| `/properties/location/[state]` | `app/properties/location/[state]/page.tsx` | client | — |
| `/properties/residential` | `app/properties/residential/page.tsx` | client | — |
| `/properties/residential/[slug]` | `app/properties/residential/[slug]/page.tsx` | server | metadata |
| `/properties/types/[type]` | `app/properties/types/[type]/page.tsx` | client | — |
| `/property-management` | `app/property-management/page.tsx` | client | — |
| `/quote` | `app/quote/page.tsx` | server | metadata |
| `/search` | `app/search/page.tsx` | client | — |
| `/sell` | `app/sell/page.tsx` | client | — |
| `/services` | `app/services/page.tsx` | server | metadata |
| `/services/advisory` | `app/services/advisory/page.tsx` | server | metadata |
| `/services/after-sales` | `app/services/after-sales/page.tsx` | server | metadata |
| `/services/builder-partnerships` | `app/services/builder-partnerships/page.tsx` | server | metadata |
| `/services/commercial` | `app/services/commercial/page.tsx` | server | metadata |
| `/services/home-loans` | `app/services/home-loans/page.tsx` | server | metadata |
| `/services/investment` | `app/services/investment/page.tsx` | server | metadata |
| `/services/legal` | `app/services/legal/page.tsx` | server | metadata |
| `/services/nri` | `app/services/nri/page.tsx` | server | metadata |
| `/showcase/[slug]` | `app/showcase/[slug]/page.tsx` | server | metadata |
| `/site-map` | `app/site-map/page.tsx` | server | metadata |
| `/state-land-portals` | `app/state-land-portals/page.tsx` | server | metadata |
| `/subscription` | `app/subscription/page.tsx` | server | metadata |
| `/sunteck-beach-residences` | `app/sunteck-beach-residences/page.tsx` | client | — |
| `/terms-and-conditions` | `app/terms-and-conditions/page.tsx` | server | metadata |
| `/tools/emi-calculator` | `app/tools/emi-calculator/page.tsx` | client | — |
| `/tools/qr-generator` | `app/tools/qr-generator/page.tsx` | client | — |

## API endpoint index


Every `route.ts` under `app/api/`. **Methods** are the exported handlers. **Access** is a static heuristic from role checks (`user_type` comparisons, `requireAdmin`, `requireAssociate`, `getCurrentUser`, session cookie reads, OTP verification calls); always confirm authorization in the handler itself. **Collections** are MongoDB collection names referenced directly in the handler (shared `lib/` helpers may touch more). ★ marks endpoints added since the previous revision.

| Endpoint | Methods | Access (heuristic) | Flags | Collections used directly |
|---|---|---|---|---|
| `/api/admin/agents` | GET | admin, associate | force-dynamic, revalidate | `agent_subscriptions`, `users` |
| `/api/admin/agents/[id]` | GET, PATCH | admin | force-dynamic, revalidate | — |
| `/api/admin/agents/[id]/credits` | POST | admin | force-dynamic, revalidate | — |
| `/api/admin/agents/[id]/subscription` | POST | admin | force-dynamic, revalidate | — |
| `/api/admin/agents/analytics` | GET | admin, associate | force-dynamic, revalidate | `listings`, `users` |
| `/api/admin/amenities` | GET, POST | admin | — | `amenities` |
| `/api/admin/amenities/[id]` | GET, PUT, DELETE | admin | — | `amenities` |
| `/api/admin/audit-logs` ★ | GET | admin | force-dynamic | `admin_activity`, `admin_activity_logs`, `users` |
| `/api/admin/automatic-reward-tasks` | GET, POST | admin, associate | force-dynamic | `automatic_reward_completions`, `automatic_reward_tasks`, `reward_transactions`, `users` |
| `/api/admin/automatic-reward-tasks/[id]` | PATCH | admin, associate | — | `admin_activity`, `automatic_reward_tasks` |
| `/api/admin/blog/auto-link` | POST | admin | — | — |
| `/api/admin/blog/categories` | GET, POST, DELETE | admin | — | `blog_categories` |
| `/api/admin/blog/keywords` | GET, POST | admin | — | `blog_keywords`, `blog_posts` |
| `/api/admin/blog/posts` | GET, POST | admin | — | `blog_posts` |
| `/api/admin/blog/posts/[id]` | GET, PUT, DELETE | admin | — | `blog_posts` |
| `/api/admin/blog/tags` | GET, POST | admin | — | `blog_posts`, `blog_tags` |
| `/api/admin/buyer-messages` | GET | admin | — | `buyer_messages` |
| `/api/admin/buyer-messages/[id]` | GET, PATCH | admin | — | `buyer_messages` |
| `/api/admin/categories` | GET, POST | admin | — | `categories` |
| `/api/admin/categories/[id]` | GET, PUT, DELETE | admin | — | `categories` |
| `/api/admin/contacts` | GET | admin | — | `contacts` |
| `/api/admin/dashboard-stats` | GET | admin | force-dynamic | `leads`, `listings`, `users` |
| `/api/admin/developers` | GET, POST | admin | force-dynamic, revalidate | `sellers` |
| `/api/admin/developers/[id]` | GET, PUT, DELETE | admin | force-dynamic, revalidate | `sellers` |
| `/api/admin/facilities` | GET, POST | admin | — | `facilities` |
| `/api/admin/facilities/[id]` | GET, PUT, DELETE | admin | — | `facilities` |
| `/api/admin/head-tags` | GET, POST | admin | — | `head_tags` |
| `/api/admin/head-tags/[id]` | GET, PUT, DELETE | admin | — | `head_tags` |
| `/api/admin/help-articles` | GET, POST, PATCH, DELETE | admin | force-dynamic, revalidate | — |
| `/api/admin/homepage-sections` | GET, POST | admin | — | `homepage_sections` |
| `/api/admin/homepage-sections/[id]` | GET, PUT, PATCH, DELETE | admin | — | `homepage_sections` |
| `/api/admin/homepage-sections/[id]/properties` | POST, DELETE | admin | — | `homepage_sections` |
| `/api/admin/homepage-sections/initialize` | POST | admin | — | `homepage_sections` |
| `/api/admin/import-export/export` | GET | admin | — | — |
| `/api/admin/import-export/import` | POST | admin | — | `listings` |
| `/api/admin/import-export/samples` | GET | admin | — | — |
| `/api/admin/import-export/validate` | POST | admin | — | — |
| `/api/admin/invoice-settings` | GET, PUT | admin | force-dynamic, revalidate | — |
| `/api/admin/invoices` | GET | admin | force-dynamic, revalidate | — |
| `/api/admin/invoices/[id]/pdf` | GET | admin | force-dynamic, runtime:nodejs, revalidate | — |
| `/api/admin/leads` | GET, POST | admin, associate | — | `leads`, `listings` |
| `/api/admin/leads/[id]` | GET, PUT, DELETE | admin | — | `leads`, `listings`, `users` |
| `/api/admin/leads/[id]/assign` | POST, DELETE | admin, associate | — | `leads`, `users` |
| `/api/admin/leads/[id]/notes` | POST | admin, associate | — | `leads` |
| `/api/admin/leads/bulk-assign` ★ | POST | admin, associate | force-dynamic | `leads`, `users` |
| `/api/admin/locations` | GET, POST | admin | — | `locations` |
| `/api/admin/locations/[id]` | GET, PUT, DELETE | admin | — | `locations` |
| `/api/admin/news` | GET, POST, PUT | admin | — | `news` |
| `/api/admin/news/[id]` | GET, PUT, DELETE | admin | — | `news` |
| `/api/admin/otp/diagnostics` | GET | admin, OTP-verified | force-dynamic | — |
| `/api/admin/payments` | GET | admin | force-dynamic, revalidate | `users` |
| `/api/admin/properties` | GET, POST | admin, associate | force-dynamic, revalidate | `listings`, `users` |
| `/api/admin/properties/[id]` | GET, PUT, DELETE | admin, associate | force-dynamic, revalidate | `listings`, `users` |
| `/api/admin/properties/[id]/review` | POST | admin | force-dynamic, revalidate | — |
| `/api/admin/properties/[id]/verification` ★ | POST | admin | force-dynamic | `listings` |
| `/api/admin/properties/bulk-review` ★ | POST | admin | force-dynamic | — |
| `/api/admin/properties/regenerate-slugs` | POST | admin | — | `listings` |
| `/api/admin/properties/review` | GET | admin | force-dynamic, revalidate | `listings` |
| `/api/admin/quotes` | GET | admin | — | `quotes` |
| `/api/admin/rera-requests` | GET | admin | force-dynamic, revalidate | — |
| `/api/admin/rera-requests/[id]` | GET, PATCH | admin | force-dynamic, revalidate | — |
| `/api/admin/reviews` | GET | admin | — | `reviews` |
| `/api/admin/reviews/[id]` | PUT, DELETE | admin | — | `admin_activity`, `reviews` |
| `/api/admin/reward-accounts` | GET, PATCH | admin, associate | force-dynamic | `users` |
| `/api/admin/reward-redemptions` | GET, PATCH | admin | force-dynamic | `admin_activity`, `agent_reward_accounts`, `reward_redemptions`, `reward_transactions` |
| `/api/admin/reward-redemptions/bulk` ★ | POST | admin | force-dynamic | — |
| `/api/admin/reward-settings` | GET, PUT | admin | force-dynamic | `admin_activity`, `reward_settings` |
| `/api/admin/reward-submissions` | GET, PATCH | admin | force-dynamic | `reward_task_submissions` |
| `/api/admin/reward-tasks` | GET, POST | admin | force-dynamic | `admin_activity`, `reward_tasks` |
| `/api/admin/reward-tasks/[id]` | PATCH | admin | — | `admin_activity`, `reward_tasks` |
| `/api/admin/seo/pages` | GET, POST | admin | — | `seo_pages` |
| `/api/admin/seo/pages/[id]` | GET, PUT, DELETE | admin | — | `seo_pages` |
| `/api/admin/seo/stats` | GET | admin | — | `blog_posts`, `listings` |
| `/api/admin/showcases` | GET, PATCH | admin | force-dynamic, revalidate | `admin_activity_logs`, `agent_subscriptions`, `digital_showcases`, `enquiries`, `listings`, `showcase_credit_transactions`, `showcase_site_settings` |
| `/api/admin/site-visits` ★ | GET | admin | force-dynamic | `users` |
| `/api/admin/site-visits/[id]` ★ | PATCH | admin | force-dynamic | — |
| `/api/admin/states` | GET, POST | admin | — | `states` |
| `/api/admin/states/[id]` | GET, PUT, DELETE | admin | — | `states` |
| `/api/admin/subscription-plans` | GET, POST | admin | force-dynamic, revalidate | `subscription_plans` |
| `/api/admin/subscription-plans/[id]` | PATCH, DELETE | admin | force-dynamic, revalidate | `subscription_plans` |
| `/api/admin/subscription-plans/initialize` | POST | admin | force-dynamic, revalidate | — |
| `/api/admin/tickets` | GET | admin | — | `tickets` |
| `/api/admin/tickets/[id]` | GET | admin | — | `tickets` |
| `/api/admin/tickets/[id]/reply` | POST | admin | — | `tickets` |
| `/api/admin/users` | GET, POST, DELETE | admin, associate, customer | — | `users` |
| `/api/admin/users/[id]/role` ★ | GET, PATCH | admin | force-dynamic | `users` |
| `/api/admin/welcome-benefit-settings` | GET, PUT | admin | force-dynamic | `admin_activity`, `welcome_benefit_settings` |
| `/api/agent/leads` | GET | admin, associate | — | `leads` |
| `/api/agent/leads/[id]` | GET, PUT | admin, associate | — | `leads`, `listings` |
| `/api/agent/profile` | PUT | authenticated session | — | `users` |
| `/api/agent/properties` | GET, POST | admin, associate | — | `listings` |
| `/api/agent/properties/[id]` | GET, PUT, DELETE | admin, associate | — | `listings` |
| `/api/agent/rera-requests` | GET, POST | admin, associate | force-dynamic, revalidate | — |
| `/api/agent/rera-requests/[id]` | GET, PATCH | admin, associate | force-dynamic, revalidate | — |
| `/api/agent/subscription` | GET | associate | force-dynamic, revalidate | — |
| `/api/agent/subscription/checkout` | POST | associate | force-dynamic, runtime:nodejs, revalidate | — |
| `/api/agent/subscription/checkout/verify` | POST | associate | force-dynamic, runtime:nodejs, revalidate | — |
| `/api/agent/subscription/invoices` | GET | associate | force-dynamic, runtime:nodejs, revalidate | — |
| `/api/agent/subscription/invoices/[id]/pdf` | GET | associate | force-dynamic, runtime:nodejs, revalidate | — |
| `/api/agent/subscription/plans` | GET | associate | force-dynamic, revalidate | `subscription_plans` |
| `/api/agent/tickets` | GET, POST | associate | — | `tickets` |
| `/api/agent/tickets/[id]` | GET, POST | associate | — | `tickets` |
| `/api/agents` | GET | associate | force-dynamic | `users` |
| `/api/associate/automatic-rewards` | GET | associate | force-dynamic | — |
| `/api/associate/dashboard-stats` | GET | associate | force-dynamic | `leads`, `listings`, `reviews` |
| `/api/associate/leads` | GET | admin, associate | — | `leads` |
| `/api/associate/leads/[id]` | GET, PUT | admin, associate | — | `leads`, `listings` |
| `/api/associate/profile` | PUT | authenticated session | — | `users` |
| `/api/associate/properties` | GET, POST | admin, associate | — | `listings` |
| `/api/associate/properties/[id]` | GET, PUT, DELETE | admin, associate | — | `listings` |
| `/api/associate/redeem` | POST | associate | force-dynamic | `agent_reward_accounts`, `reward_redemptions`, `reward_settings`, `reward_transactions` |
| `/api/associate/rera-requests` | GET, POST | admin, associate | force-dynamic, revalidate | — |
| `/api/associate/rera-requests/[id]` | GET, PATCH | admin, associate | force-dynamic, revalidate | — |
| `/api/associate/reviews` | GET | admin, associate | — | `listings`, `reviews` |
| `/api/associate/reward-tasks` | GET, POST | associate | force-dynamic | `admin_activity`, `reward_task_submissions`, `reward_tasks` |
| `/api/associate/rewards` | GET | associate | force-dynamic | — |
| `/api/associate/showcases` | GET, POST, PATCH | associate | force-dynamic, revalidate | `digital_showcases`, `listings`, `showcase_credit_transactions`, `users` |
| `/api/associate/site-visits` ★ | GET | associate | force-dynamic | — |
| `/api/associate/tickets` | GET, POST | associate | — | `tickets` |
| `/api/associate/tickets/[id]` | GET, POST | associate | — | `tickets` |
| `/api/associates` | GET | associate | force-dynamic | `listings`, `users` |
| `/api/auth/apple` | POST | associate, customer | — | `users` |
| `/api/auth/buyer-quick-register` | POST | customer | — | `users` |
| `/api/auth/delete-account` | POST | admin | force-dynamic, revalidate | `leads`, `listings`, `tickets`, `users` |
| `/api/auth/google` | POST | customer | — | `users` |
| `/api/auth/login` | POST | authenticated session | — | `users` |
| `/api/auth/logout` | POST | authenticated session | — | — |
| `/api/auth/me` | GET | authenticated session | force-dynamic, revalidate | — |
| `/api/auth/otp/delivery-report` | POST | public (no session check detected) | force-dynamic | — |
| `/api/auth/otp/login` | POST | customer, OTP-verified | — | `users` |
| `/api/auth/otp/send` | POST | authenticated session | — | — |
| `/api/auth/register` | POST | associate, customer, OTP-verified | — | `users`, `welcome_benefit_settings` |
| `/api/blog/posts` | GET, PUT, DELETE | admin | — | `blog_posts` |
| `/api/buyer/favorites` ★ | GET, POST | authenticated session | force-dynamic | — |
| `/api/buyer/favorites/[propertyId]` ★ | DELETE | authenticated session | force-dynamic | — |
| `/api/buyer/inquiries` | GET | authenticated session | — | `leads` |
| `/api/buyer/messages` | GET, POST | authenticated session | — | `buyer_messages` |
| `/api/buyer/messages/[id]/reply` | POST | authenticated session | — | `buyer_messages` |
| `/api/buyer/saved-searches` ★ | GET, POST | authenticated session | force-dynamic | — |
| `/api/buyer/saved-searches/[id]` ★ | PATCH, DELETE | authenticated session | force-dynamic | — |
| `/api/buyer/site-visits` ★ | GET, POST | authenticated session | force-dynamic | — |
| `/api/callback` | POST | public (no session check detected) | — | `callbacks` |
| `/api/categories` | GET | public (no session check detected) | — | `categories` |
| `/api/contact` | POST | public (no session check detected) | — | `contacts` |
| `/api/cron/lead-followups` ★ | GET | public (no session check detected) | force-dynamic | `leads` |
| `/api/cron/subscription-expiry` ★ | GET | public (no session check detected) | force-dynamic | — |
| `/api/developers` | GET | public (no session check detected) | — | `listings`, `sellers` |
| `/api/developers/[slug]` | GET | public (no session check detected) | — | `listings`, `sellers` |
| `/api/developers/[slug]/projects` | GET | public (no session check detected) | — | `listings`, `sellers` |
| `/api/enquiries` | POST | public (no session check detected) | — | `enquiries` |
| `/api/enquiries/verified` | POST | OTP-verified | force-dynamic | `digital_showcases`, `enquiries`, `leads`, `listings`, `users` |
| `/api/head-tags` | GET | public (no session check detected) | — | `head_tags` |
| `/api/health` | GET | public (no session check detected) | force-dynamic | — |
| `/api/homepage-sections` | GET, POST | public (no session check detected) | — | `homepage_sections` |
| `/api/homepage-sections-with-properties` | GET | public (no session check detected) | force-dynamic, revalidate | `homepage_sections`, `listings` |
| `/api/homepage-sections/[id]/properties` | POST, DELETE | admin | — | `homepage_sections` |
| `/api/imagekit-auth` | GET | public (no session check detected) | — | — |
| `/api/locations/[slug]` | GET | public (no session check detected) | — | `listings`, `locations` |
| `/api/news` | GET | public (no session check detected) | — | `news` |
| `/api/news/[slug]` | GET | public (no session check detected) | — | `news` |
| `/api/notifications` | GET, PATCH | authenticated session | force-dynamic, revalidate | — |
| `/api/notifications/[id]` | PATCH | authenticated session | force-dynamic, revalidate | — |
| `/api/otp/send` | POST | public (no session check detected) | — | — |
| `/api/otp/verify` | POST | OTP-verified | — | — |
| `/api/properties` | GET | authenticated session | force-dynamic, revalidate | `listings` |
| `/api/properties/[id]` | GET | public (no session check detected) | — | `listings`, `reviews` |
| `/api/properties/[id]/reviews` | GET, POST | customer | force-dynamic | `enquiries`, `listings`, `reviews` |
| `/api/properties/compare` ★ | GET | public (no session check detected) | force-dynamic | `listings` |
| `/api/properties/type-lookup/[slug]` | GET | public (no session check detected) | — | `listings` |
| `/api/property-enquiry` | POST | associate, customer | — | `enquiries`, `leads`, `listings`, `users` |
| `/api/quote` | POST | public (no session check detected) | — | `quotes` |
| `/api/reports` | POST | authenticated session | — | `content_reports` |
| `/api/reviews/[id]/actions` | POST | authenticated session | — | `review_reports`, `review_votes`, `reviews` |
| `/api/search/voice` | GET, POST | authenticated session | force-dynamic, revalidate | `listings`, `locations`, `sellers` |
| `/api/sell-enquiry` | POST | public (no session check detected) | — | `sell_enquiries` |
| `/api/send-eoi` | POST | public (no session check detected) | — | — |
| `/api/showcase/[slug]/brochure` | GET | public (no session check detected) | force-dynamic, runtime:nodejs, revalidate | — |
| `/api/showcase/[slug]/qr` | GET | public (no session check detected) | force-dynamic, revalidate | — |
| `/api/site-visits/[id]` ★ | PATCH | associate | force-dynamic | — |
| `/api/site-visits/slots` ★ | GET | public (no session check detected) | force-dynamic | — |
| `/api/states` | GET | public (no session check detected) | — | `states` |
| `/api/subscription/plans` | GET | public (no session check detected) | force-dynamic, revalidate | `subscription_plans` |
| `/api/upload` | POST | public (no session check detected) | — | — |
| `/api/user/notification-preferences` ★ | GET, PUT | authenticated session | force-dynamic | `users` |
| `/api/user/phone` | POST | OTP-verified | — | `users` |
| `/api/user/profile` | PUT | associate | — | `users` |
| `/api/webhooks/razorpay` | POST | public (no session check detected) | force-dynamic, runtime:nodejs, revalidate | `razorpay_webhook_events` |
| `/api/well-known/apple-app-site-association` | GET | public (no session check detected) | force-static | — |
| `/api/well-known/assetlinks` | GET | public (no session check detected) | force-static | — |

## MongoDB collection index


Collection names passed as string literals to `.collection("…")`. Collections reached only through constants (for example `SUBSCRIPTION_COLLECTIONS` in `lib/agent-subscriptions.ts`, `NOTIFICATIONS_COLLECTION` in `lib/notifications.ts`, and the OTP challenge store in `lib/otp-auth/`) are described in the feature domains above.

| Collection | Files | Referenced in |
|---|---:|---|
| `admin_activity` | 10 | `app/api/admin/audit-logs/route.ts`, `app/api/admin/automatic-reward-tasks/[id]/route.ts`, `app/api/admin/reviews/[id]/route.ts`, `app/api/admin/reward-redemptions/route.ts`, `app/api/admin/reward-settings/route.ts`, `app/api/admin/reward-tasks/[id]/route.ts`, `app/api/admin/reward-tasks/route.ts`, `app/api/admin/welcome-benefit-settings/route.ts`, `app/api/associate/reward-tasks/route.ts`, `lib/reward-system.ts` |
| `admin_activity_logs` | 5 | `app/api/admin/audit-logs/route.ts`, `app/api/admin/showcases/route.ts`, `lib/admin-audit.ts`, `lib/digital-showcases.ts`, `lib/head-tag-activity.ts` |
| `agent_reward_accounts` | 4 | `app/api/admin/reward-redemptions/route.ts`, `app/api/associate/redeem/route.ts`, `lib/automatic-rewards.ts`, `lib/reward-system.ts` |
| `agent_subscriptions` | 4 | `app/admin/showcases/[id]/page.tsx`, `app/api/admin/agents/route.ts`, `app/api/admin/showcases/route.ts`, `lib/digital-showcases.ts` |
| `amenities` | 2 | `app/api/admin/amenities/[id]/route.ts`, `app/api/admin/amenities/route.ts` |
| `automatic_reward_completions` | 3 | `app/api/admin/automatic-reward-tasks/route.ts`, `lib/automatic-rewards.ts`, `lib/reward-system.ts` |
| `automatic_reward_tasks` | 4 | `app/api/admin/automatic-reward-tasks/[id]/route.ts`, `app/api/admin/automatic-reward-tasks/route.ts`, `lib/automatic-rewards.ts`, `lib/reward-system.ts` |
| `blog_categories` | 1 | `app/api/admin/blog/categories/route.ts` |
| `blog_keywords` | 1 | `app/api/admin/blog/keywords/route.ts` |
| `blog_posts` | 12 | `app/api/admin/blog/keywords/route.ts`, `app/api/admin/blog/posts/[id]/route.ts`, `app/api/admin/blog/posts/route.ts`, `app/api/admin/blog/tags/route.ts`, `app/api/admin/seo/stats/route.ts`, `app/api/blog/posts/route.ts`, `app/blog/[slug]/page.tsx`, `app/blog/_actions.ts`, `app/blogs/[slug]/page.tsx`, `app/blogs/_actions.ts`, `app/blogs/page.tsx`, `app/sitemap.ts` |
| `blog_tags` | 1 | `app/api/admin/blog/tags/route.ts` |
| `buyer_messages` | 4 | `app/api/admin/buyer-messages/[id]/route.ts`, `app/api/admin/buyer-messages/route.ts`, `app/api/buyer/messages/[id]/reply/route.ts`, `app/api/buyer/messages/route.ts` |
| `callbacks` | 1 | `app/api/callback/route.ts` |
| `categories` | 3 | `app/api/admin/categories/[id]/route.ts`, `app/api/admin/categories/route.ts`, `app/api/categories/route.ts` |
| `contacts` | 2 | `app/api/admin/contacts/route.ts`, `app/api/contact/route.ts` |
| `content_reports` | 1 | `app/api/reports/route.ts` |
| `digital_showcases` | 6 | `app/admin/showcases/[id]/page.tsx`, `app/api/admin/showcases/route.ts`, `app/api/associate/showcases/route.ts`, `app/api/enquiries/verified/route.ts`, `lib/agent-subscriptions.ts`, `lib/digital-showcases.ts` |
| `enquiries` | 5 | `app/api/admin/showcases/route.ts`, `app/api/enquiries/route.ts`, `app/api/enquiries/verified/route.ts`, `app/api/properties/[id]/reviews/route.ts`, `app/api/property-enquiry/route.ts` |
| `facilities` | 2 | `app/api/admin/facilities/[id]/route.ts`, `app/api/admin/facilities/route.ts` |
| `head_tags` | 4 | `app/api/admin/head-tags/[id]/route.ts`, `app/api/admin/head-tags/route.ts`, `app/api/head-tags/route.ts`, `components/layout/custom-head-tags.tsx` |
| `homepage_sections` | 8 | `app/api/admin/homepage-sections/[id]/properties/route.ts`, `app/api/admin/homepage-sections/[id]/route.ts`, `app/api/admin/homepage-sections/initialize/route.ts`, `app/api/admin/homepage-sections/route.ts`, `app/api/homepage-sections-with-properties/route.ts`, `app/api/homepage-sections/[id]/properties/route.ts`, `app/api/homepage-sections/route.ts`, `test-db-connection.ts` |
| `leads` | 16 | `app/api/admin/dashboard-stats/route.ts`, `app/api/admin/leads/[id]/assign/route.ts`, `app/api/admin/leads/[id]/notes/route.ts`, `app/api/admin/leads/[id]/route.ts`, `app/api/admin/leads/bulk-assign/route.ts`, `app/api/admin/leads/route.ts`, `app/api/agent/leads/[id]/route.ts`, `app/api/agent/leads/route.ts`, `app/api/associate/dashboard-stats/route.ts`, `app/api/associate/leads/[id]/route.ts`, `app/api/associate/leads/route.ts`, `app/api/auth/delete-account/route.ts`, `app/api/buyer/inquiries/route.ts`, `app/api/cron/lead-followups/route.ts`, `app/api/enquiries/verified/route.ts`, `app/api/property-enquiry/route.ts` |
| `listings` | 50 | `app/admin/showcases/[id]/page.tsx`, `app/api/admin/agents/analytics/route.ts`, `app/api/admin/dashboard-stats/route.ts`, `app/api/admin/import-export/import/route.ts`, `app/api/admin/leads/[id]/route.ts`, `app/api/admin/leads/route.ts`, `app/api/admin/properties/[id]/route.ts`, `app/api/admin/properties/[id]/verification/route.ts`, `app/api/admin/properties/regenerate-slugs/route.ts`, `app/api/admin/properties/review/route.ts`, `app/api/admin/properties/route.ts`, `app/api/admin/seo/stats/route.ts`, `app/api/admin/showcases/route.ts`, `app/api/agent/leads/[id]/route.ts`, `app/api/agent/properties/[id]/route.ts`, `app/api/agent/properties/route.ts`, `app/api/associate/dashboard-stats/route.ts`, `app/api/associate/leads/[id]/route.ts`, `app/api/associate/properties/[id]/route.ts`, `app/api/associate/properties/route.ts`, `app/api/associate/reviews/route.ts`, `app/api/associate/showcases/route.ts`, `app/api/associates/route.ts`, `app/api/auth/delete-account/route.ts`, `app/api/developers/[slug]/projects/route.ts`, `app/api/developers/[slug]/route.ts`, `app/api/developers/route.ts`, `app/api/enquiries/verified/route.ts`, `app/api/homepage-sections-with-properties/route.ts`, `app/api/locations/[slug]/route.ts`, `app/api/properties/[id]/reviews/route.ts`, `app/api/properties/[id]/route.ts`, `app/api/properties/compare/route.ts`, `app/api/properties/route.ts`, `app/api/properties/type-lookup/[slug]/route.ts`, `app/api/property-enquiry/route.ts`, `app/api/search/voice/route.ts`, `app/office-space/[slug]/page.tsx`, `app/properties/[id]/page.tsx`, `app/properties/commercial/[slug]/page.tsx`, `app/properties/lands/[slug]/page.tsx`, `app/properties/residential/[slug]/page.tsx`, `app/sitemap.ts`, `lib/agent-subscriptions.ts`, `lib/automatic-rewards.ts`, `lib/blog-auto-link.ts`, `lib/digital-showcases.ts`, `lib/favorites.ts`, `lib/saved-searches.ts`, `lib/site-visits.ts` |
| `locations` | 5 | `app/api/admin/locations/[id]/route.ts`, `app/api/admin/locations/route.ts`, `app/api/locations/[slug]/route.ts`, `app/api/search/voice/route.ts`, `app/sitemap.ts` |
| `news` | 5 | `app/api/admin/news/[id]/route.ts`, `app/api/admin/news/route.ts`, `app/api/news/[slug]/route.ts`, `app/api/news/route.ts`, `app/sitemap.ts` |
| `quotes` | 2 | `app/api/admin/quotes/route.ts`, `app/api/quote/route.ts` |
| `razorpay_webhook_events` | 1 | `app/api/webhooks/razorpay/route.ts` |
| `rera_requests` | 1 | `lib/automatic-rewards.ts` |
| `review_reports` | 1 | `app/api/reviews/[id]/actions/route.ts` |
| `review_votes` | 1 | `app/api/reviews/[id]/actions/route.ts` |
| `reviews` | 7 | `app/api/admin/reviews/[id]/route.ts`, `app/api/admin/reviews/route.ts`, `app/api/associate/dashboard-stats/route.ts`, `app/api/associate/reviews/route.ts`, `app/api/properties/[id]/reviews/route.ts`, `app/api/properties/[id]/route.ts`, `app/api/reviews/[id]/actions/route.ts` |
| `reward_redemptions` | 3 | `app/api/admin/reward-redemptions/route.ts`, `app/api/associate/redeem/route.ts`, `lib/reward-system.ts` |
| `reward_settings` | 3 | `app/api/admin/reward-settings/route.ts`, `app/api/associate/redeem/route.ts`, `lib/reward-system.ts` |
| `reward_task_submissions` | 3 | `app/api/admin/reward-submissions/route.ts`, `app/api/associate/reward-tasks/route.ts`, `lib/reward-system.ts` |
| `reward_tasks` | 4 | `app/api/admin/reward-tasks/[id]/route.ts`, `app/api/admin/reward-tasks/route.ts`, `app/api/associate/reward-tasks/route.ts`, `lib/reward-system.ts` |
| `reward_transactions` | 5 | `app/api/admin/automatic-reward-tasks/route.ts`, `app/api/admin/reward-redemptions/route.ts`, `app/api/associate/redeem/route.ts`, `lib/automatic-rewards.ts`, `lib/reward-system.ts` |
| `sell_enquiries` | 1 | `app/api/sell-enquiry/route.ts` |
| `sellers` | 12 | `app/api/admin/developers/[id]/route.ts`, `app/api/admin/developers/route.ts`, `app/api/developers/[slug]/projects/route.ts`, `app/api/developers/[slug]/route.ts`, `app/api/developers/route.ts`, `app/api/search/voice/route.ts`, `app/office-space/[slug]/page.tsx`, `app/properties/[id]/page.tsx`, `app/properties/commercial/[slug]/page.tsx`, `app/properties/lands/[slug]/page.tsx`, `app/properties/residential/[slug]/page.tsx`, `app/sitemap.ts` |
| `seo_pages` | 2 | `app/api/admin/seo/pages/[id]/route.ts`, `app/api/admin/seo/pages/route.ts` |
| `showcase_credit_transactions` | 3 | `app/api/admin/showcases/route.ts`, `app/api/associate/showcases/route.ts`, `lib/agent-subscriptions.ts` |
| `showcase_site_settings` | 3 | `app/api/admin/showcases/route.ts`, `lib/agent-subscriptions.ts`, `lib/digital-showcases.ts` |
| `states` | 3 | `app/api/admin/states/[id]/route.ts`, `app/api/admin/states/route.ts`, `app/api/states/route.ts` |
| `subscription_plans` | 4 | `app/api/admin/subscription-plans/[id]/route.ts`, `app/api/admin/subscription-plans/route.ts`, `app/api/agent/subscription/plans/route.ts`, `app/api/subscription/plans/route.ts` |
| `tickets` | 8 | `app/api/admin/tickets/[id]/reply/route.ts`, `app/api/admin/tickets/[id]/route.ts`, `app/api/admin/tickets/route.ts`, `app/api/agent/tickets/[id]/route.ts`, `app/api/agent/tickets/route.ts`, `app/api/associate/tickets/[id]/route.ts`, `app/api/associate/tickets/route.ts`, `app/api/auth/delete-account/route.ts` |
| `users` | 44 | `app/admin/showcases/[id]/page.tsx`, `app/api/admin/agents/analytics/route.ts`, `app/api/admin/agents/route.ts`, `app/api/admin/audit-logs/route.ts`, `app/api/admin/automatic-reward-tasks/route.ts`, `app/api/admin/dashboard-stats/route.ts`, `app/api/admin/leads/[id]/assign/route.ts`, `app/api/admin/leads/[id]/route.ts`, `app/api/admin/leads/bulk-assign/route.ts`, `app/api/admin/payments/route.ts`, `app/api/admin/properties/[id]/route.ts`, `app/api/admin/properties/route.ts`, `app/api/admin/reward-accounts/route.ts`, `app/api/admin/site-visits/route.ts`, `app/api/admin/users/[id]/role/route.ts`, `app/api/admin/users/route.ts`, `app/api/agent/profile/route.ts`, `app/api/agents/route.ts`, `app/api/associate/profile/route.ts`, `app/api/associate/showcases/route.ts`, `app/api/associates/route.ts`, `app/api/auth/apple/route.ts`, `app/api/auth/buyer-quick-register/route.ts`, `app/api/auth/delete-account/route.ts`, `app/api/auth/google/route.ts`, `app/api/auth/login/route.ts`, `app/api/auth/otp/login/route.ts`, `app/api/auth/register/route.ts`, `app/api/enquiries/verified/route.ts`, `app/api/property-enquiry/route.ts`, `app/api/user/notification-preferences/route.ts`, `app/api/user/phone/route.ts`, `app/api/user/profile/route.ts`, `lib/agent-subscriptions.ts`, `lib/auth.ts`, `lib/automatic-rewards.ts`, `lib/digital-showcases.ts`, `lib/invoices.ts`, `lib/notifications.ts`, `lib/otp-auth/index.ts`, `lib/otp-auth/users.ts`, `lib/push.ts`, `lib/reward-system.ts`, `lib/saved-searches.ts` |
| `welcome_benefit_settings` | 3 | `app/api/admin/welcome-benefit-settings/route.ts`, `app/api/auth/register/route.ts`, `lib/agent-subscriptions.ts` |

## Environment variable index


Names only (never values) of `process.env.*` variables read in source. `NEXT_PUBLIC_*` variables are inlined into client bundles; every other variable must remain server-only.

| Variable | Files | Referenced in |
|---|---:|---|
| `AIRTEL_DLT_ENTITY_ID` | 1 | `lib/otp-auth/providers/airtel.ts` |
| `AIRTEL_DLT_SENDER_ID` | 1 | `lib/otp-auth/providers/airtel.ts` |
| `AIRTEL_DLT_TEMPLATE_ID` | 1 | `lib/otp-auth/providers/airtel.ts` |
| `AIRTEL_DLT_TEMPLATE_TEXT` | 1 | `lib/otp-auth/providers/airtel.ts` |
| `AIRTEL_IQ_API_ENDPOINT` | 1 | `lib/otp-auth/providers/airtel.ts` |
| `AIRTEL_IQ_CUSTOMER_ID` | 1 | `lib/otp-auth/providers/airtel.ts` |
| `AIRTEL_IQ_PASSWORD` | 1 | `lib/otp-auth/providers/airtel.ts` |
| `AIRTEL_IQ_USERNAME` | 1 | `lib/otp-auth/providers/airtel.ts` |
| `ANDROID_PACKAGE_NAME` | 1 | `app/api/well-known/assetlinks/route.ts` |
| `ANDROID_SHA256_FINGERPRINTS` | 1 | `app/api/well-known/assetlinks/route.ts` |
| `APPLE_CLIENT_ID` | 1 | `app/api/auth/apple/route.ts` |
| `APPLE_TEAM_ID` | 1 | `app/api/well-known/apple-app-site-association/route.ts` |
| `AUTH_SECRET` | 3 | `lib/otp-auth/index.ts`, `lib/rate-limit.ts`, `lib/session-token.ts` |
| `CRON_SECRET` | 1 | `lib/cron-auth.ts` |
| `IMAGEKIT_PRIVATE_KEY` | 3 | `app/api/imagekit-auth/route.ts`, `app/api/upload/route.ts`, `lib/imagekit.ts` |
| `IOS_BUNDLE_ID` | 1 | `app/api/well-known/apple-app-site-association/route.ts` |
| `MONGODB_DB` | 3 | `lib/db.ts`, `lib/mongodb.ts`, `scripts/migrate-to-land2land.mjs` |
| `MONGODB_URI` | 26 | `app/api/admin/blog/auto-link/route.ts`, `app/api/admin/blog/categories/route.ts`, `app/api/admin/blog/posts/[id]/route.ts`, `app/api/admin/blog/posts/route.ts`, `app/api/admin/contacts/route.ts`, `app/api/admin/quotes/route.ts`, `app/api/auth/apple/route.ts`, `app/api/auth/delete-account/route.ts`, `app/api/auth/google/route.ts`, `app/api/auth/login/route.ts`, `app/api/auth/register/route.ts`, `app/api/blog/posts/route.ts`, `app/blog/[slug]/page.tsx`, `app/blog/_actions.ts`, `app/blogs/[slug]/page.tsx`, `app/office-space/[slug]/page.tsx`, `app/properties/[id]/page.tsx`, `app/properties/commercial/[slug]/page.tsx`, `app/properties/lands/[slug]/page.tsx`, `app/properties/residential/[slug]/page.tsx`, `app/sitemap.ts`, `lib/db.ts`, `lib/mongodb.ts`, `lib/session-token.ts`, `scripts/migrate-to-land2land.mjs`, `test-db-connection.ts` |
| `MSG91_AUTHKEY` | 1 | `lib/otp-auth/providers/msg91.ts` |
| `NEXT_PUBLIC_APP_URL` | 2 | `app/admin/homepage-sections/[id]/page.tsx`, `lib/push.ts` |
| `NEXT_PUBLIC_BASE_URL` | 2 | `lib/email.ts`, `lib/push.ts` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | 2 | `lib/firebase.ts`, `next.config.mjs` |
| `NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT` | 1 | `lib/automatic-rewards.ts` |
| `NEXT_PUBLIC_MSG91_WIDGET_ID` | 1 | `components/auth/msg91-widget.ts` |
| `NEXT_PUBLIC_MSG91_WIDGET_TOKEN` | 1 | `components/auth/msg91-widget.ts` |
| `NODE_ENV` | 10 | `app/admin/homepage-sections/[id]/page.tsx`, `app/api/auth/apple/route.ts`, `app/api/auth/buyer-quick-register/route.ts`, `app/api/auth/google/route.ts`, `app/api/auth/login/route.ts`, `app/api/property-enquiry/route.ts`, `components/debug/LinkValidatorDebug.tsx`, `hooks/useValidateLink.ts`, `lib/otp-auth/users.ts`, `next.config.mjs` |
| `ONESIGNAL_APP_ID` | 1 | `lib/push.ts` |
| `ONESIGNAL_REST_API_KEY` | 2 | `lib/push.test.ts`, `lib/push.ts` |
| `OTP_DLR_WEBHOOK_SECRET` | 2 | `app/api/admin/otp/diagnostics/route.ts`, `lib/otp-auth/delivery-report.ts` |
| `OTP_PROVIDER` | 1 | `lib/otp-auth/index.ts` |
| `OTP_PROVIDER_2` | 1 | `lib/otp-auth/index.ts` |
| `OTP_SECRET` | 2 | `lib/otp-auth/index.ts`, `lib/otp.ts` |
| `OTP_SECRET_2` | 1 | `lib/otp.ts` |
| `RATE_LIMIT_DISABLED` | 1 | `lib/rate-limit.ts` |
| `RAZORPAY_KEY_ID` | 1 | `lib/razorpay.ts` |
| `RAZORPAY_KEY_SECRET` | 1 | `lib/razorpay.ts` |
| `RAZORPAY_WEBHOOK_SECRET` | 3 | `app/api/agent/subscription/checkout/route.ts`, `app/api/webhooks/razorpay/route.ts`, `lib/razorpay.ts` |
| `SMTP_PASS` | 3 | `app/api/send-eoi/route.ts`, `lib/email.ts`, `lib/otp.ts` |
| `SMTP_USER` | 9 | `app/api/auth/register/route.ts`, `app/api/callback/route.ts`, `app/api/contact/route.ts`, `app/api/enquiries/route.ts`, `app/api/enquiries/verified/route.ts`, `app/api/property-enquiry/route.ts`, `app/api/quote/route.ts`, `app/api/send-eoi/route.ts`, `lib/email.ts` |
| `TWILIO_ACCOUNT_SID` | 1 | `lib/otp-auth/providers/twilio.ts` |
| `TWILIO_AUTH_TOKEN` | 1 | `lib/otp-auth/providers/twilio.ts` |
| `TWILIO_VERIFY_SERVICE_SID` | 1 | `lib/otp-auth/providers/twilio.ts` |
| `TWOFACTOR_API_KEY` | 2 | `lib/otp-auth/providers/two-factor.ts`, `lib/otp.ts` |
| `apiKey` | 1 | `next.config.mjs` |

## Directory inventory

Recursive tracked-file counts by top-level entry:

| Top-level path | Tracked files |
|---|---:|
| `.env.example` | 1 |
| `.gitignore` | 1 |
| `.htaccess` | 1 |
| `.v0-cms/` | 49 |
| `LAND2LAND_ENHANCEMENTS.md` | 1 |
| `PAYMENT_PROCESS.md` | 1 |
| `PROJECT_CODEBASE_REFERENCE.md` | 1 |
| `README.md` | 1 |
| `app/` | 452 |
| `assets/` | 6 |
| `components.json` | 1 |
| `components/` | 279 |
| `cr.md` | 1 |
| `data/` | 9 |
| `google2a84e53130347dd4.html` | 1 |
| `google6f4a1e619e90c33a.html` | 1 |
| `googlec8f150c9f14d99a9.html` | 1 |
| `hooks/` | 9 |
| `info.php` | 1 |
| `lib/` | 96 |
| `llms.txt` | 1 |
| `md.md` | 1 |
| `middleware.ts` | 1 |
| `next.config.mjs` | 1 |
| `package.json` | 1 |
| `postcss.config.mjs` | 1 |
| `property-detail.png` | 1 |
| `property-details-section.png` | 1 |
| `propety.json` | 1 |
| `public/` | 239 |
| `scripts/` | 4 |
| `styles/` | 2 |
| `tailwind.config.ts` | 1 |
| `test-db-connection.ts` | 1 |
| `tsconfig.json` | 1 |
| `v0-cms.config.ts` | 1 |
| `vercel.json` | 1 |
| `vitest.config.ts` | 1 |

Root-level tracked files: **27**.

Recursive tracked-file counts for all directories:

| Directory | Tracked files below it |
|---|---:|
| `.v0-cms/` | 49 |
| `.v0-cms/guides/` | 49 |
| `app/` | 426 |
| `app/[slug]/` | 2 |
| `app/about/` | 3 |
| `app/account/` | 1 |
| `app/account/delete/` | 1 |
| `app/admin/` | 65 |
| `app/admin/agents/` | 2 |
| `app/admin/agents/[id]/` | 1 |
| `app/admin/amenities/` | 3 |
| `app/admin/amenities/[id]/` | 1 |
| `app/admin/amenities/[id]/edit/` | 1 |
| `app/admin/amenities/new/` | 1 |
| `app/admin/blog/` | 4 |
| `app/admin/blog/[id]/` | 1 |
| `app/admin/blog/[id]/edit/` | 1 |
| `app/admin/blog/graphql/` | 1 |
| `app/admin/blog/new/` | 1 |
| `app/admin/categories/` | 3 |
| `app/admin/categories/[id]/` | 1 |
| `app/admin/categories/[id]/edit/` | 1 |
| `app/admin/categories/new/` | 1 |
| `app/admin/contacts/` | 1 |
| `app/admin/dashboard/` | 1 |
| `app/admin/developers/` | 3 |
| `app/admin/developers/[id]/` | 1 |
| `app/admin/developers/[id]/edit/` | 1 |
| `app/admin/developers/new/` | 1 |
| `app/admin/facilities/` | 3 |
| `app/admin/facilities/[id]/` | 1 |
| `app/admin/facilities/[id]/edit/` | 1 |
| `app/admin/facilities/new/` | 1 |
| `app/admin/head-tags/` | 1 |
| `app/admin/help-articles/` | 1 |
| `app/admin/homepage-sections/` | 3 |
| `app/admin/homepage-sections/[id]/` | 2 |
| `app/admin/import-export/` | 1 |
| `app/admin/invoice-settings/` | 1 |
| `app/admin/leads/` | 1 |
| `app/admin/locations/` | 4 |
| `app/admin/locations/[id]/` | 1 |
| `app/admin/locations/[id]/edit/` | 1 |
| `app/admin/locations/new/` | 1 |
| `app/admin/login/` | 1 |
| `app/admin/messages/` | 1 |
| `app/admin/payments/` | 1 |
| `app/admin/properties/` | 4 |
| `app/admin/properties/[id]/` | 1 |
| `app/admin/properties/[id]/edit/` | 1 |
| `app/admin/properties/new/` | 1 |
| `app/admin/properties/review/` | 1 |
| `app/admin/quotes/` | 1 |
| `app/admin/register/` | 1 |
| `app/admin/rera-requests/` | 2 |
| `app/admin/rera-requests/[id]/` | 1 |
| `app/admin/reviews/` | 1 |
| `app/admin/reward-center/` | 2 |
| `app/admin/reward-center/automatic/` | 1 |
| `app/admin/rewards/` | 2 |
| `app/admin/rewards/welcome-benefit/` | 1 |
| `app/admin/seo/` | 5 |
| `app/admin/seo/pages/` | 3 |
| `app/admin/seo/pages/[id]/` | 1 |
| `app/admin/seo/pages/[id]/edit/` | 1 |
| `app/admin/seo/pages/new/` | 2 |
| `app/admin/showcases/` | 2 |
| `app/admin/showcases/[id]/` | 1 |
| `app/admin/states/` | 3 |
| `app/admin/states/[id]/` | 1 |
| `app/admin/states/[id]/edit/` | 1 |
| `app/admin/states/new/` | 1 |
| `app/admin/subscription-plans/` | 1 |
| `app/admin/tickets/` | 3 |
| `app/admin/tickets/[id]/` | 2 |
| `app/admin/tickets/[id]/reply/` | 1 |
| `app/admin/users/` | 1 |
| `app/agent/` | 16 |
| `app/agent/dashboard/` | 1 |
| `app/agent/leads/` | 1 |
| `app/agent/login/` | 1 |
| `app/agent/profile/` | 1 |
| `app/agent/properties/` | 3 |
| `app/agent/properties/[id]/` | 1 |
| `app/agent/properties/[id]/edit/` | 1 |
| `app/agent/properties/new/` | 1 |
| `app/agent/register/` | 1 |
| `app/agent/rera/` | 3 |
| `app/agent/rera/[id]/` | 1 |
| `app/agent/rera/new/` | 1 |
| `app/agent/reviews/` | 1 |
| `app/agent/subscription/` | 1 |
| `app/agent/tickets/` | 2 |
| `app/agent/tickets/[id]/` | 1 |
| `app/agreements/` | 4 |
| `app/agreements/buyer-advisory/` | 1 |
| `app/agreements/channel-partner/` | 1 |
| `app/agreements/enquiry-form-terms/` | 1 |
| `app/agreements/seller-mandate/` | 1 |
| `app/api/` | 169 |
| `app/api/admin/` | 79 |
| `app/api/admin/agents/` | 5 |
| `app/api/admin/agents/[id]/` | 3 |
| `app/api/admin/agents/[id]/credits/` | 1 |
| `app/api/admin/agents/[id]/subscription/` | 1 |
| `app/api/admin/agents/analytics/` | 1 |
| `app/api/admin/amenities/` | 2 |
| `app/api/admin/amenities/[id]/` | 1 |
| `app/api/admin/automatic-reward-tasks/` | 2 |
| `app/api/admin/automatic-reward-tasks/[id]/` | 1 |
| `app/api/admin/blog/` | 6 |
| `app/api/admin/blog/auto-link/` | 1 |
| `app/api/admin/blog/categories/` | 1 |
| `app/api/admin/blog/keywords/` | 1 |
| `app/api/admin/blog/posts/` | 2 |
| `app/api/admin/blog/posts/[id]/` | 1 |
| `app/api/admin/blog/tags/` | 1 |
| `app/api/admin/buyer-messages/` | 2 |
| `app/api/admin/buyer-messages/[id]/` | 1 |
| `app/api/admin/categories/` | 2 |
| `app/api/admin/categories/[id]/` | 1 |
| `app/api/admin/contacts/` | 1 |
| `app/api/admin/dashboard-stats/` | 1 |
| `app/api/admin/developers/` | 2 |
| `app/api/admin/developers/[id]/` | 1 |
| `app/api/admin/facilities/` | 2 |
| `app/api/admin/facilities/[id]/` | 1 |
| `app/api/admin/head-tags/` | 2 |
| `app/api/admin/head-tags/[id]/` | 1 |
| `app/api/admin/help-articles/` | 1 |
| `app/api/admin/homepage-sections/` | 4 |
| `app/api/admin/homepage-sections/[id]/` | 2 |
| `app/api/admin/homepage-sections/[id]/properties/` | 1 |
| `app/api/admin/homepage-sections/initialize/` | 1 |
| `app/api/admin/import-export/` | 4 |
| `app/api/admin/import-export/export/` | 1 |
| `app/api/admin/import-export/import/` | 1 |
| `app/api/admin/import-export/samples/` | 1 |
| `app/api/admin/import-export/validate/` | 1 |
| `app/api/admin/invoice-settings/` | 1 |
| `app/api/admin/invoices/` | 2 |
| `app/api/admin/invoices/[id]/` | 1 |
| `app/api/admin/invoices/[id]/pdf/` | 1 |
| `app/api/admin/leads/` | 4 |
| `app/api/admin/leads/[id]/` | 3 |
| `app/api/admin/leads/[id]/assign/` | 1 |
| `app/api/admin/leads/[id]/notes/` | 1 |
| `app/api/admin/locations/` | 2 |
| `app/api/admin/locations/[id]/` | 1 |
| `app/api/admin/news/` | 2 |
| `app/api/admin/news/[id]/` | 1 |
| `app/api/admin/otp/` | 1 |
| `app/api/admin/otp/diagnostics/` | 1 |
| `app/api/admin/payments/` | 1 |
| `app/api/admin/properties/` | 5 |
| `app/api/admin/properties/[id]/` | 2 |
| `app/api/admin/properties/[id]/review/` | 1 |
| `app/api/admin/properties/regenerate-slugs/` | 1 |
| `app/api/admin/properties/review/` | 1 |
| `app/api/admin/quotes/` | 1 |
| `app/api/admin/rera-requests/` | 2 |
| `app/api/admin/rera-requests/[id]/` | 1 |
| `app/api/admin/reviews/` | 2 |
| `app/api/admin/reviews/[id]/` | 1 |
| `app/api/admin/reward-accounts/` | 1 |
| `app/api/admin/reward-redemptions/` | 1 |
| `app/api/admin/reward-settings/` | 1 |
| `app/api/admin/reward-submissions/` | 1 |
| `app/api/admin/reward-tasks/` | 2 |
| `app/api/admin/reward-tasks/[id]/` | 1 |
| `app/api/admin/seo/` | 3 |
| `app/api/admin/seo/pages/` | 2 |
| `app/api/admin/seo/pages/[id]/` | 1 |
| `app/api/admin/seo/stats/` | 1 |
| `app/api/admin/showcases/` | 1 |
| `app/api/admin/states/` | 2 |
| `app/api/admin/states/[id]/` | 1 |
| `app/api/admin/subscription-plans/` | 3 |
| `app/api/admin/subscription-plans/[id]/` | 1 |
| `app/api/admin/subscription-plans/initialize/` | 1 |
| `app/api/admin/tickets/` | 3 |
| `app/api/admin/tickets/[id]/` | 2 |
| `app/api/admin/tickets/[id]/reply/` | 1 |
| `app/api/admin/users/` | 1 |
| `app/api/admin/welcome-benefit-settings/` | 1 |
| `app/api/agent/` | 15 |
| `app/api/agent/leads/` | 2 |
| `app/api/agent/leads/[id]/` | 1 |
| `app/api/agent/profile/` | 1 |
| `app/api/agent/properties/` | 2 |
| `app/api/agent/properties/[id]/` | 1 |
| `app/api/agent/rera-requests/` | 2 |
| `app/api/agent/rera-requests/[id]/` | 1 |
| `app/api/agent/subscription/` | 6 |
| `app/api/agent/subscription/checkout/` | 2 |
| `app/api/agent/subscription/checkout/verify/` | 1 |
| `app/api/agent/subscription/invoices/` | 2 |
| `app/api/agent/subscription/invoices/[id]/` | 1 |
| `app/api/agent/subscription/invoices/[id]/pdf/` | 1 |
| `app/api/agent/subscription/plans/` | 1 |
| `app/api/agent/tickets/` | 2 |
| `app/api/agent/tickets/[id]/` | 1 |
| `app/api/agents/` | 1 |
| `app/api/associate/` | 16 |
| `app/api/associate/automatic-rewards/` | 1 |
| `app/api/associate/dashboard-stats/` | 1 |
| `app/api/associate/leads/` | 2 |
| `app/api/associate/leads/[id]/` | 1 |
| `app/api/associate/profile/` | 1 |
| `app/api/associate/properties/` | 2 |
| `app/api/associate/properties/[id]/` | 1 |
| `app/api/associate/redeem/` | 1 |
| `app/api/associate/rera-requests/` | 2 |
| `app/api/associate/rera-requests/[id]/` | 1 |
| `app/api/associate/reviews/` | 1 |
| `app/api/associate/reward-tasks/` | 1 |
| `app/api/associate/rewards/` | 1 |
| `app/api/associate/showcases/` | 1 |
| `app/api/associate/tickets/` | 2 |
| `app/api/associate/tickets/[id]/` | 1 |
| `app/api/associates/` | 1 |
| `app/api/auth/` | 11 |
| `app/api/auth/apple/` | 1 |
| `app/api/auth/buyer-quick-register/` | 1 |
| `app/api/auth/delete-account/` | 1 |
| `app/api/auth/google/` | 1 |
| `app/api/auth/login/` | 1 |
| `app/api/auth/logout/` | 1 |
| `app/api/auth/me/` | 1 |
| `app/api/auth/otp/` | 3 |
| `app/api/auth/otp/delivery-report/` | 1 |
| `app/api/auth/otp/login/` | 1 |
| `app/api/auth/otp/send/` | 1 |
| `app/api/auth/register/` | 1 |
| `app/api/blog/` | 1 |
| `app/api/blog/posts/` | 1 |
| `app/api/buyer/` | 3 |
| `app/api/buyer/inquiries/` | 1 |
| `app/api/buyer/messages/` | 2 |
| `app/api/buyer/messages/[id]/` | 1 |
| `app/api/buyer/messages/[id]/reply/` | 1 |
| `app/api/callback/` | 1 |
| `app/api/categories/` | 1 |
| `app/api/contact/` | 1 |
| `app/api/developers/` | 3 |
| `app/api/developers/[slug]/` | 2 |
| `app/api/developers/[slug]/projects/` | 1 |
| `app/api/enquiries/` | 2 |
| `app/api/enquiries/verified/` | 1 |
| `app/api/head-tags/` | 1 |
| `app/api/health/` | 1 |
| `app/api/homepage-sections-with-properties/` | 1 |
| `app/api/homepage-sections/` | 2 |
| `app/api/homepage-sections/[id]/` | 1 |
| `app/api/homepage-sections/[id]/properties/` | 1 |
| `app/api/imagekit-auth/` | 1 |
| `app/api/locations/` | 1 |
| `app/api/locations/[slug]/` | 1 |
| `app/api/news/` | 2 |
| `app/api/news/[slug]/` | 1 |
| `app/api/notifications/` | 2 |
| `app/api/notifications/[id]/` | 1 |
| `app/api/otp/` | 2 |
| `app/api/otp/send/` | 1 |
| `app/api/otp/verify/` | 1 |
| `app/api/properties/` | 4 |
| `app/api/properties/[id]/` | 2 |
| `app/api/properties/[id]/reviews/` | 1 |
| `app/api/properties/type-lookup/` | 1 |
| `app/api/properties/type-lookup/[slug]/` | 1 |
| `app/api/property-enquiry/` | 1 |
| `app/api/quote/` | 1 |
| `app/api/reports/` | 1 |
| `app/api/reviews/` | 1 |
| `app/api/reviews/[id]/` | 1 |
| `app/api/reviews/[id]/actions/` | 1 |
| `app/api/search/` | 1 |
| `app/api/search/voice/` | 1 |
| `app/api/sell-enquiry/` | 1 |
| `app/api/send-eoi/` | 1 |
| `app/api/showcase/` | 2 |
| `app/api/showcase/[slug]/` | 2 |
| `app/api/showcase/[slug]/brochure/` | 1 |
| `app/api/showcase/[slug]/qr/` | 1 |
| `app/api/states/` | 1 |
| `app/api/subscription/` | 1 |
| `app/api/subscription/plans/` | 1 |
| `app/api/upload/` | 1 |
| `app/api/user/` | 2 |
| `app/api/user/phone/` | 1 |
| `app/api/user/profile/` | 1 |
| `app/api/webhooks/` | 1 |
| `app/api/webhooks/razorpay/` | 1 |
| `app/api/well-known/` | 2 |
| `app/api/well-known/apple-app-site-association/` | 1 |
| `app/api/well-known/assetlinks/` | 1 |
| `app/area-converter/` | 2 |
| `app/associate/` | 18 |
| `app/associate/dashboard/` | 2 |
| `app/associate/leads/` | 1 |
| `app/associate/login/` | 1 |
| `app/associate/profile/` | 1 |
| `app/associate/properties/` | 3 |
| `app/associate/properties/[id]/` | 1 |
| `app/associate/properties/[id]/edit/` | 1 |
| `app/associate/properties/new/` | 1 |
| `app/associate/register/` | 1 |
| `app/associate/rera/` | 3 |
| `app/associate/rera/[id]/` | 1 |
| `app/associate/rera/new/` | 1 |
| `app/associate/reviews/` | 1 |
| `app/associate/rewards/` | 1 |
| `app/associate/subscription/` | 1 |
| `app/associate/tickets/` | 2 |
| `app/associate/tickets/[id]/` | 1 |
| `app/auth/` | 4 |
| `app/auth/login/` | 2 |
| `app/auth/register/` | 2 |
| `app/bigha-to-acre/` | 1 |
| `app/blog/` | 9 |
| `app/blog/[slug]/` | 3 |
| `app/blog/preview/` | 1 |
| `app/blog/preview/[slug]/` | 1 |
| `app/blogs/` | 7 |
| `app/blogs/[slug]/` | 3 |
| `app/builder/` | 8 |
| `app/builder/analytics/` | 1 |
| `app/builder/leads/` | 1 |
| `app/builder/messages/` | 1 |
| `app/builder/profile/` | 1 |
| `app/builder/properties/` | 1 |
| `app/builder/settings/` | 1 |
| `app/buy/` | 1 |
| `app/buyer/` | 8 |
| `app/buyer/inquiries/` | 1 |
| `app/buyer/messages/` | 1 |
| `app/buyer/profile/` | 1 |
| `app/buyer/saved-properties/` | 1 |
| `app/buyer/settings/` | 1 |
| `app/career/` | 2 |
| `app/contact/` | 3 |
| `app/cookie-policy/` | 1 |
| `app/dashboard/` | 2 |
| `app/developer/` | 2 |
| `app/developer/[slug]/` | 2 |
| `app/developers/` | 3 |
| `app/disclaimer/` | 1 |
| `app/farms/` | 1 |
| `app/favorites/` | 2 |
| `app/find-agent/` | 1 |
| `app/find-associate/` | 2 |
| `app/grievance-redressal/` | 1 |
| `app/guides/` | 3 |
| `app/guides/[state]/` | 2 |
| `app/guides/[state]/[policy]/` | 1 |
| `app/gurugram-master-plan/` | 1 |
| `app/help/` | 3 |
| `app/help/[slug]/` | 1 |
| `app/how-it-works/` | 2 |
| `app/investments/` | 2 |
| `app/land/` | 7 |
| `app/land/abadi-land/` | 1 |
| `app/land/agricultural/` | 1 |
| `app/land/commercial-plot/` | 1 |
| `app/land/farmland/` | 1 |
| `app/land/industrial/` | 1 |
| `app/land/residential-plot/` | 1 |
| `app/land/vacant/` | 1 |
| `app/location/` | 2 |
| `app/location/[slug]/` | 2 |
| `app/messages/` | 1 |
| `app/news/` | 5 |
| `app/news/[slug]/` | 2 |
| `app/office-space/` | 3 |
| `app/office-space/[slug]/` | 2 |
| `app/offline/` | 1 |
| `app/portfolio/` | 1 |
| `app/pricing/` | 2 |
| `app/privacy-policy/` | 1 |
| `app/properties/` | 19 |
| `app/properties/[id]/` | 4 |
| `app/properties/[id]/preview/` | 1 |
| `app/properties/[id]/reviews/` | 1 |
| `app/properties/category/` | 1 |
| `app/properties/category/[category]/` | 1 |
| `app/properties/commercial/` | 3 |
| `app/properties/commercial/[slug]/` | 2 |
| `app/properties/location/` | 1 |
| `app/properties/location/[state]/` | 1 |
| `app/properties/lands/` | 3 |
| `app/properties/lands/[slug]/` | 2 |
| `app/properties/residential/` | 3 |
| `app/properties/residential/[slug]/` | 2 |
| `app/properties/types/` | 1 |
| `app/properties/types/[type]/` | 1 |
| `app/property-management/` | 1 |
| `app/quote/` | 1 |
| `app/search/` | 2 |
| `app/sell/` | 2 |
| `app/services/` | 10 |
| `app/services/advisory/` | 1 |
| `app/services/after-sales/` | 1 |
| `app/services/builder-partnerships/` | 1 |
| `app/services/commercial/` | 1 |
| `app/services/home-loans/` | 1 |
| `app/services/investment/` | 1 |
| `app/services/legal/` | 1 |
| `app/services/nri/` | 1 |
| `app/showcase/` | 3 |
| `app/showcase/[slug]/` | 3 |
| `app/site-map/` | 1 |
| `app/state-land-portals/` | 1 |
| `app/subscription/` | 1 |
| `app/sunteck-beach-residences/` | 1 |
| `app/terms-and-conditions/` | 1 |
| `app/tools/` | 2 |
| `app/tools/emi-calculator/` | 1 |
| `app/tools/qr-generator/` | 1 |
| `assets/` | 6 |
| `assets/fonts/` | 6 |
| `components/` | 267 |
| `components/account/` | 3 |
| `components/admin/` | 21 |
| `components/agent/` | 2 |
| `components/agreements/` | 1 |
| `components/associate/` | 7 |
| `components/auth/` | 9 |
| `components/blog/` | 8 |
| `components/blog/block-editor/` | 4 |
| `components/dashboard/` | 7 |
| `components/debug/` | 1 |
| `components/enquiry/` | 1 |
| `components/forms/` | 20 |
| `components/guides/` | 2 |
| `components/help/` | 2 |
| `components/i18n/` | 2 |
| `components/icons/` | 1 |
| `components/land/` | 3 |
| `components/layout/` | 13 |
| `components/location/` | 10 |
| `components/mobile/` | 13 |
| `components/pricing/` | 1 |
| `components/property/` | 24 |
| `components/rera/` | 1 |
| `components/search/` | 1 |
| `components/sections/` | 45 |
| `components/seo/` | 1 |
| `components/services/` | 1 |
| `components/showcase/` | 3 |
| `components/tools/` | 2 |
| `components/ui/` | 61 |
| `data/` | 9 |
| `hooks/` | 7 |
| `lib/` | 64 |
| `lib/i18n/` | 5 |
| `lib/otp-auth/` | 13 |
| `lib/otp-auth/providers/` | 8 |
| `public/` | 238 |
| `public/banners/` | 27 |
| `public/guides/` | 13 |
| `public/icons/` | 4 |
| `public/images/` | 20 |
| `public/images/land/` | 7 |
| `public/images/state-guides/` | 10 |
| `public/img/` | 65 |
| `public/land-types/` | 7 |
| `public/locations/` | 8 |
| `public/regions/` | 6 |
| `public/testimonials/` | 4 |
| `public/videos/` | 8 |
| `scripts/` | 4 |
| `styles/` | 2 |

## Complete file and folder structure


Every path below is tracked in Git at generation time. Empty directories are omitted because Git does not track them.

```text
Land2Land/
├── .v0-cms/
│   └── guides/
│       ├── bhu-naksha-haryana.md
│       ├── bihar-bihar-bhumi-mutation-online-application-status-and-timelines.md
│       ├── bihar-how-to-buy-land-in-bihar-ownership-verification-registration-and-mutation.md
│       ├── bihar-land-registration-charges-in-bihar-2026-stamp-duty-and-fees.md
│       ├── bihar-new-circle-rates-in-bihar-2026-mvr-rules-and-online-valuation.md
│       ├── buy-agricultural-land-haryana.md
│       ├── gujarat-1-acre-land-price-in-gujarat-rates-and-jantri-guide.md
│       ├── gujarat-agricultural-land-conversion-in-gujarat-na-rules-and-fees.md
│       ├── gujarat-agricultural-land-for-sale-in-gujarat-buying-guide.md
│       ├── gujarat-can-non-farmers-buy-agricultural-land-in-gujarat.md
│       ├── gujarat-can-rajasthan-farmers-buy-agricultural-land-in-gujarat.md
│       ├── gujarat-how-to-sell-agricultural-land-in-gujarat-complete-guide.md
│       ├── gujarat-land-buying-rules-in-gujarat-documents-and-registration.md
│       ├── gurgaon-circle-rates.md
│       ├── intkal-haryana.md
│       ├── jamabandi-nakal-haryana.md
│       ├── karnataka-how-to-check-karnataka-land-records-by-survey-number-bhoomi-rtc-guide.md
│       ├── karnataka-how-to-check-land-details-and-registration-charges-in-karnataka.md
│       ├── karnataka-land-conversion-in-karnataka-rules-application-and-status.md
│       ├── karnataka-land-value-in-karnataka-guidance-value-market-price-and-online-valuation.md
│       ├── maharashtra-bhu-naksha-maharashtra-search-land-parcel-maps-online.md
│       ├── maharashtra-how-to-buy-land-in-maharashtra-eligibility-and-legal-checks.md
│       ├── maharashtra-how-to-check-maharashtra-land-records-online-mahabhulekh.md
│       ├── maharashtra-land-valuation-in-maharashtra-asr-and-ready-reckoner-guide.md
│       ├── non-farmer-agricultural-land-haryana.md
│       ├── punjab-punjab-land-measurement-units-marla-kanal-bigha-and-acre.md
│       ├── punjab-types-of-land-in-punjab-soil-land-use-and-revenue-records.md
│       ├── rajasthan-1-acre-land-price-in-rajasthan-dlc-rates-and-buying-costs.md
│       ├── rajasthan-best-areas-to-buy-large-land-parcels-in-rajasthan.md
│       ├── rajasthan-how-to-buy-land-in-jaipur-locations-rules-and-costs.md
│       ├── rajasthan-land-rates-in-rajasthan-dlc-conversion-and-riico-guide.md
│       ├── rajasthan-rajasthan-agricultural-land-purchase-limit-ceiling-rules.md
│       ├── tamil-nadu-1-acre-agricultural-land-price-in-tamil-nadu-buying-guide.md
│       ├── tamil-nadu-10-agricultural-land-portals-in-tamil-nadu-to-explore.md
│       ├── tamil-nadu-5-best-areas-to-buy-land-in-tamil-nadu-location-guide.md
│       ├── tamil-nadu-agricultural-land-rates-in-tamil-nadu-price-guide.md
│       ├── tamil-nadu-agricultural-land-registration-fees-in-tamil-nadu.md
│       ├── tamil-nadu-how-to-buy-agricultural-land-in-tamil-nadu-legal-guide.md
│       ├── tamil-nadu-why-agricultural-land-prices-in-coimbatore-reach-crores.md
│       ├── telangana-bhu-bharati-telangana-portal-login-and-application-status.md
│       ├── telangana-bhu-naksha-telangana-find-land-maps-by-survey-number.md
│       ├── telangana-check-land-details-in-telangana-by-survey-number.md
│       ├── telangana-how-to-buy-land-in-telangana-buyer-s-checklist.md
│       ├── telangana-how-to-check-prohibited-land-in-telangana.md
│       ├── telangana-non-agricultural-land-registration-in-telangana.md
│       ├── telangana-section-22-a-lands-in-telangana-rules-and-list-removal.md
│       ├── uttar-pradesh-how-to-check-bhu-naksha-in-up-online-plot-maps-and-khasra-details.md
│       ├── uttar-pradesh-how-to-check-land-records-and-registry-charges-in-uttar-pradesh.md
│       └── uttar-pradesh-land-use-change-in-uttar-pradesh-section-80-rules-and-approval-process.md
├── app/
│   ├── [slug]/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── about/
│   │   ├── layout.tsx
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── account/
│   │   └── delete/
│   │       └── page.tsx
│   ├── admin/
│   │   ├── agents/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── amenities/
│   │   │   ├── [id]/
│   │   │   │   └── edit/
│   │   │   │       └── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── audit-logs/
│   │   │   └── page.tsx
│   │   ├── blog/
│   │   │   ├── [id]/
│   │   │   │   └── edit/
│   │   │   │       └── page.tsx
│   │   │   ├── graphql/
│   │   │   │   └── queries.ts
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── categories/
│   │   │   ├── [id]/
│   │   │   │   └── edit/
│   │   │   │       └── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── contacts/
│   │   │   └── page.tsx
│   │   ├── dashboard/
│   │   │   └── page.tsx
│   │   ├── developers/
│   │   │   ├── [id]/
│   │   │   │   └── edit/
│   │   │   │       └── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── facilities/
│   │   │   ├── [id]/
│   │   │   │   └── edit/
│   │   │   │       └── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── head-tags/
│   │   │   └── page.tsx
│   │   ├── help-articles/
│   │   │   └── page.tsx
│   │   ├── homepage-sections/
│   │   │   ├── [id]/
│   │   │   │   ├── loading.tsx
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── import-export/
│   │   │   └── page.tsx
│   │   ├── invoice-settings/
│   │   │   └── page.tsx
│   │   ├── leads/
│   │   │   └── page.tsx
│   │   ├── locations/
│   │   │   ├── [id]/
│   │   │   │   └── edit/
│   │   │   │       └── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   ├── loading.tsx
│   │   │   └── page.tsx
│   │   ├── login/
│   │   │   └── page.tsx
│   │   ├── messages/
│   │   │   └── page.tsx
│   │   ├── payments/
│   │   │   └── page.tsx
│   │   ├── properties/
│   │   │   ├── [id]/
│   │   │   │   └── edit/
│   │   │   │       └── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   ├── review/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── quotes/
│   │   │   └── page.tsx
│   │   ├── register/
│   │   │   └── page.tsx
│   │   ├── rera-requests/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── reviews/
│   │   │   └── page.tsx
│   │   ├── reward-center/
│   │   │   ├── automatic/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── rewards/
│   │   │   ├── welcome-benefit/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── seo/
│   │   │   ├── pages/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── edit/
│   │   │   │   │       └── page.tsx
│   │   │   │   └── new/
│   │   │   │       ├── loading.tsx
│   │   │   │       └── page.tsx
│   │   │   ├── loading.tsx
│   │   │   └── page.tsx
│   │   ├── showcases/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── site-visits/
│   │   │   └── page.tsx
│   │   ├── states/
│   │   │   ├── [id]/
│   │   │   │   └── edit/
│   │   │   │       └── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── subscription-plans/
│   │   │   └── page.tsx
│   │   ├── tickets/
│   │   │   ├── [id]/
│   │   │   │   ├── reply/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── users/
│   │   │   └── page.tsx
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── agent/
│   │   ├── dashboard/
│   │   │   └── page.tsx
│   │   ├── leads/
│   │   │   └── page.tsx
│   │   ├── login/
│   │   │   └── page.tsx
│   │   ├── profile/
│   │   │   └── page.tsx
│   │   ├── properties/
│   │   │   ├── [id]/
│   │   │   │   └── edit/
│   │   │   │       └── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── register/
│   │   │   └── page.tsx
│   │   ├── rera/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── reviews/
│   │   │   └── page.tsx
│   │   ├── subscription/
│   │   │   └── page.tsx
│   │   ├── tickets/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   └── layout.tsx
│   ├── agreements/
│   │   ├── buyer-advisory/
│   │   │   └── page.tsx
│   │   ├── channel-partner/
│   │   │   └── page.tsx
│   │   ├── enquiry-form-terms/
│   │   │   └── page.tsx
│   │   └── seller-mandate/
│   │       └── page.tsx
│   ├── api/
│   │   ├── admin/
│   │   │   ├── agents/
│   │   │   │   ├── [id]/
│   │   │   │   │   ├── credits/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   ├── subscription/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── analytics/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── amenities/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── audit-logs/
│   │   │   │   └── route.ts
│   │   │   ├── automatic-reward-tasks/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── blog/
│   │   │   │   ├── auto-link/
│   │   │   │   │   └── route.ts
│   │   │   │   ├── categories/
│   │   │   │   │   └── route.ts
│   │   │   │   ├── keywords/
│   │   │   │   │   └── route.ts
│   │   │   │   ├── posts/
│   │   │   │   │   ├── [id]/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   └── tags/
│   │   │   │       └── route.ts
│   │   │   ├── buyer-messages/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── categories/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── contacts/
│   │   │   │   └── route.ts
│   │   │   ├── dashboard-stats/
│   │   │   │   └── route.ts
│   │   │   ├── developers/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── facilities/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── head-tags/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── help-articles/
│   │   │   │   └── route.ts
│   │   │   ├── homepage-sections/
│   │   │   │   ├── [id]/
│   │   │   │   │   ├── properties/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── initialize/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── import-export/
│   │   │   │   ├── export/
│   │   │   │   │   └── route.ts
│   │   │   │   ├── import/
│   │   │   │   │   └── route.ts
│   │   │   │   ├── samples/
│   │   │   │   │   └── route.ts
│   │   │   │   └── validate/
│   │   │   │       └── route.ts
│   │   │   ├── invoice-settings/
│   │   │   │   └── route.ts
│   │   │   ├── invoices/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── pdf/
│   │   │   │   │       └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── leads/
│   │   │   │   ├── [id]/
│   │   │   │   │   ├── assign/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   ├── notes/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── bulk-assign/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── locations/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── news/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── otp/
│   │   │   │   └── diagnostics/
│   │   │   │       └── route.ts
│   │   │   ├── payments/
│   │   │   │   └── route.ts
│   │   │   ├── properties/
│   │   │   │   ├── [id]/
│   │   │   │   │   ├── review/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   ├── verification/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── bulk-review/
│   │   │   │   │   └── route.ts
│   │   │   │   ├── regenerate-slugs/
│   │   │   │   │   └── route.ts
│   │   │   │   ├── review/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── quotes/
│   │   │   │   └── route.ts
│   │   │   ├── rera-requests/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── reviews/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── reward-accounts/
│   │   │   │   └── route.ts
│   │   │   ├── reward-redemptions/
│   │   │   │   ├── bulk/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── reward-settings/
│   │   │   │   └── route.ts
│   │   │   ├── reward-submissions/
│   │   │   │   └── route.ts
│   │   │   ├── reward-tasks/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── seo/
│   │   │   │   ├── pages/
│   │   │   │   │   ├── [id]/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   └── stats/
│   │   │   │       └── route.ts
│   │   │   ├── showcases/
│   │   │   │   └── route.ts
│   │   │   ├── site-visits/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── states/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── subscription-plans/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   ├── initialize/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── tickets/
│   │   │   │   ├── [id]/
│   │   │   │   │   ├── reply/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── users/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── role/
│   │   │   │   │       └── route.ts
│   │   │   │   └── route.ts
│   │   │   └── welcome-benefit-settings/
│   │   │       └── route.ts
│   │   ├── agent/
│   │   │   ├── leads/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── profile/
│   │   │   │   └── route.ts
│   │   │   ├── properties/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── rera-requests/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── subscription/
│   │   │   │   ├── checkout/
│   │   │   │   │   ├── verify/
│   │   │   │   │   │   └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── invoices/
│   │   │   │   │   ├── [id]/
│   │   │   │   │   │   └── pdf/
│   │   │   │   │   │       └── route.ts
│   │   │   │   │   └── route.ts
│   │   │   │   ├── plans/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   └── tickets/
│   │   │       ├── [id]/
│   │   │       │   └── route.ts
│   │   │       └── route.ts
│   │   ├── agents/
│   │   │   └── route.ts
│   │   ├── associate/
│   │   │   ├── automatic-rewards/
│   │   │   │   └── route.ts
│   │   │   ├── dashboard-stats/
│   │   │   │   └── route.ts
│   │   │   ├── leads/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── profile/
│   │   │   │   └── route.ts
│   │   │   ├── properties/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── redeem/
│   │   │   │   └── route.ts
│   │   │   ├── rera-requests/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── reviews/
│   │   │   │   └── route.ts
│   │   │   ├── reward-tasks/
│   │   │   │   └── route.ts
│   │   │   ├── rewards/
│   │   │   │   └── route.ts
│   │   │   ├── showcases/
│   │   │   │   └── route.ts
│   │   │   ├── site-visits/
│   │   │   │   └── route.ts
│   │   │   └── tickets/
│   │   │       ├── [id]/
│   │   │       │   └── route.ts
│   │   │       └── route.ts
│   │   ├── associates/
│   │   │   └── route.ts
│   │   ├── auth/
│   │   │   ├── apple/
│   │   │   │   └── route.ts
│   │   │   ├── buyer-quick-register/
│   │   │   │   └── route.ts
│   │   │   ├── delete-account/
│   │   │   │   └── route.ts
│   │   │   ├── google/
│   │   │   │   └── route.ts
│   │   │   ├── login/
│   │   │   │   └── route.ts
│   │   │   ├── logout/
│   │   │   │   └── route.ts
│   │   │   ├── me/
│   │   │   │   └── route.ts
│   │   │   ├── otp/
│   │   │   │   ├── delivery-report/
│   │   │   │   │   └── route.ts
│   │   │   │   ├── login/
│   │   │   │   │   └── route.ts
│   │   │   │   └── send/
│   │   │   │       └── route.ts
│   │   │   └── register/
│   │   │       └── route.ts
│   │   ├── blog/
│   │   │   └── posts/
│   │   │       └── route.ts
│   │   ├── buyer/
│   │   │   ├── favorites/
│   │   │   │   ├── [propertyId]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── inquiries/
│   │   │   │   └── route.ts
│   │   │   ├── messages/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── reply/
│   │   │   │   │       └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── saved-searches/
│   │   │   │   ├── [id]/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   └── site-visits/
│   │   │       └── route.ts
│   │   ├── callback/
│   │   │   └── route.ts
│   │   ├── categories/
│   │   │   └── route.ts
│   │   ├── contact/
│   │   │   └── route.ts
│   │   ├── cron/
│   │   │   ├── lead-followups/
│   │   │   │   └── route.ts
│   │   │   └── subscription-expiry/
│   │   │       └── route.ts
│   │   ├── developers/
│   │   │   ├── [slug]/
│   │   │   │   ├── projects/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   └── route.ts
│   │   ├── enquiries/
│   │   │   ├── verified/
│   │   │   │   └── route.ts
│   │   │   └── route.ts
│   │   ├── head-tags/
│   │   │   └── route.ts
│   │   ├── health/
│   │   │   └── route.ts
│   │   ├── homepage-sections/
│   │   │   ├── [id]/
│   │   │   │   └── properties/
│   │   │   │       └── route.ts
│   │   │   └── route.ts
│   │   ├── homepage-sections-with-properties/
│   │   │   └── route.ts
│   │   ├── imagekit-auth/
│   │   │   └── route.ts
│   │   ├── locations/
│   │   │   └── [slug]/
│   │   │       └── route.ts
│   │   ├── news/
│   │   │   ├── [slug]/
│   │   │   │   └── route.ts
│   │   │   └── route.ts
│   │   ├── notifications/
│   │   │   ├── [id]/
│   │   │   │   └── route.ts
│   │   │   └── route.ts
│   │   ├── otp/
│   │   │   ├── send/
│   │   │   │   └── route.ts
│   │   │   └── verify/
│   │   │       └── route.ts
│   │   ├── properties/
│   │   │   ├── [id]/
│   │   │   │   ├── reviews/
│   │   │   │   │   └── route.ts
│   │   │   │   └── route.ts
│   │   │   ├── compare/
│   │   │   │   └── route.ts
│   │   │   ├── type-lookup/
│   │   │   │   └── [slug]/
│   │   │   │       └── route.ts
│   │   │   └── route.ts
│   │   ├── property-enquiry/
│   │   │   └── route.ts
│   │   ├── quote/
│   │   │   └── route.ts
│   │   ├── reports/
│   │   │   └── route.ts
│   │   ├── reviews/
│   │   │   └── [id]/
│   │   │       └── actions/
│   │   │           └── route.ts
│   │   ├── search/
│   │   │   └── voice/
│   │   │       └── route.ts
│   │   ├── sell-enquiry/
│   │   │   └── route.ts
│   │   ├── send-eoi/
│   │   │   └── route.ts
│   │   ├── showcase/
│   │   │   └── [slug]/
│   │   │       ├── brochure/
│   │   │       │   └── route.ts
│   │   │       └── qr/
│   │   │           └── route.ts
│   │   ├── site-visits/
│   │   │   ├── [id]/
│   │   │   │   └── route.ts
│   │   │   └── slots/
│   │   │       └── route.ts
│   │   ├── states/
│   │   │   └── route.ts
│   │   ├── subscription/
│   │   │   └── plans/
│   │   │       └── route.ts
│   │   ├── upload/
│   │   │   └── route.ts
│   │   ├── user/
│   │   │   ├── notification-preferences/
│   │   │   │   └── route.ts
│   │   │   ├── phone/
│   │   │   │   └── route.ts
│   │   │   └── profile/
│   │   │       └── route.ts
│   │   ├── webhooks/
│   │   │   └── razorpay/
│   │   │       └── route.ts
│   │   └── well-known/
│   │       ├── apple-app-site-association/
│   │       │   └── route.ts
│   │       └── assetlinks/
│   │           └── route.ts
│   ├── area-converter/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── associate/
│   │   ├── dashboard/
│   │   │   ├── loading.tsx
│   │   │   └── page.tsx
│   │   ├── leads/
│   │   │   └── page.tsx
│   │   ├── login/
│   │   │   └── page.tsx
│   │   ├── profile/
│   │   │   └── page.tsx
│   │   ├── properties/
│   │   │   ├── [id]/
│   │   │   │   └── edit/
│   │   │   │       └── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── register/
│   │   │   └── page.tsx
│   │   ├── rera/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   ├── new/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── reviews/
│   │   │   └── page.tsx
│   │   ├── rewards/
│   │   │   └── page.tsx
│   │   ├── site-visits/
│   │   │   └── page.tsx
│   │   ├── subscription/
│   │   │   └── page.tsx
│   │   ├── tickets/
│   │   │   ├── [id]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   └── layout.tsx
│   ├── auth/
│   │   ├── login/
│   │   │   ├── loading.tsx
│   │   │   └── page.tsx
│   │   └── register/
│   │       ├── loading.tsx
│   │       └── page.tsx
│   ├── bigha-to-acre/
│   │   └── page.tsx
│   ├── blog/
│   │   ├── [slug]/
│   │   │   ├── _blog-detail-components.tsx
│   │   │   ├── loading.tsx
│   │   │   └── page.tsx
│   │   ├── preview/
│   │   │   └── [slug]/
│   │   │       └── page.tsx
│   │   ├── _actions.ts
│   │   ├── _components.tsx
│   │   ├── layout.tsx
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── blogs/
│   │   ├── [slug]/
│   │   │   ├── _blog-detail-components.tsx
│   │   │   ├── loading.tsx
│   │   │   └── page.tsx
│   │   ├── _actions.ts
│   │   ├── layout.tsx
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── builder/
│   │   ├── analytics/
│   │   │   └── page.tsx
│   │   ├── leads/
│   │   │   └── page.tsx
│   │   ├── messages/
│   │   │   └── page.tsx
│   │   ├── profile/
│   │   │   └── page.tsx
│   │   ├── properties/
│   │   │   └── page.tsx
│   │   ├── settings/
│   │   │   └── page.tsx
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── buy/
│   │   └── page.tsx
│   ├── buyer/
│   │   ├── inquiries/
│   │   │   └── page.tsx
│   │   ├── messages/
│   │   │   └── page.tsx
│   │   ├── profile/
│   │   │   └── page.tsx
│   │   ├── saved-properties/
│   │   │   └── page.tsx
│   │   ├── settings/
│   │   │   └── page.tsx
│   │   ├── site-visits/
│   │   │   └── page.tsx
│   │   ├── layout.tsx
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── career/
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── compare/
│   │   └── page.tsx
│   ├── contact/
│   │   ├── layout.tsx
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── cookie-policy/
│   │   └── page.tsx
│   ├── dashboard/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── developer/
│   │   └── [slug]/
│   │       ├── loading.tsx
│   │       └── page.tsx
│   ├── developers/
│   │   ├── layout.tsx
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── disclaimer/
│   │   └── page.tsx
│   ├── farms/
│   │   └── page.tsx
│   ├── favorites/
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── find-agent/
│   │   └── page.tsx
│   ├── find-associate/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── grievance-redressal/
│   │   └── page.tsx
│   ├── guides/
│   │   ├── [state]/
│   │   │   ├── [policy]/
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   └── page.tsx
│   ├── gurugram-master-plan/
│   │   └── page.tsx
│   ├── help/
│   │   ├── [slug]/
│   │   │   └── page.tsx
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── how-it-works/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── investments/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── land/
│   │   ├── abadi-land/
│   │   │   └── page.tsx
│   │   ├── agricultural/
│   │   │   └── page.tsx
│   │   ├── commercial-plot/
│   │   │   └── page.tsx
│   │   ├── farmland/
│   │   │   └── page.tsx
│   │   ├── industrial/
│   │   │   └── page.tsx
│   │   ├── residential-plot/
│   │   │   └── page.tsx
│   │   └── vacant/
│   │       └── page.tsx
│   ├── location/
│   │   └── [slug]/
│   │       ├── loading.tsx
│   │       └── page.tsx
│   ├── messages/
│   │   └── page.tsx
│   ├── news/
│   │   ├── [slug]/
│   │   │   ├── loading.tsx
│   │   │   └── page.tsx
│   │   ├── layout.tsx
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── office-space/
│   │   ├── [slug]/
│   │   │   ├── loading.tsx
│   │   │   └── page.tsx
│   │   └── page.tsx
│   ├── offline/
│   │   └── page.tsx
│   ├── portfolio/
│   │   └── page.tsx
│   ├── pricing/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── privacy-policy/
│   │   └── page.tsx
│   ├── properties/
│   │   ├── [id]/
│   │   │   ├── preview/
│   │   │   │   └── page.tsx
│   │   │   ├── reviews/
│   │   │   │   └── page.tsx
│   │   │   ├── loading.tsx
│   │   │   └── page.tsx
│   │   ├── category/
│   │   │   └── [category]/
│   │   │       └── page.tsx
│   │   ├── commercial/
│   │   │   ├── [slug]/
│   │   │   │   ├── loading.tsx
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── lands/
│   │   │   ├── [slug]/
│   │   │   │   ├── loading.tsx
│   │   │   │   └── page.tsx
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx
│   │   ├── location/
│   │   │   └── [state]/
│   │   │       └── page.tsx
│   │   ├── residential/
│   │   │   ├── [slug]/
│   │   │   │   ├── loading.tsx
│   │   │   │   └── page.tsx
│   │   │   └── page.tsx
│   │   ├── types/
│   │   │   └── [type]/
│   │   │       └── page.tsx
│   │   ├── layout.tsx
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── property-management/
│   │   └── page.tsx
│   ├── quote/
│   │   └── page.tsx
│   ├── search/
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── sell/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── services/
│   │   ├── advisory/
│   │   │   └── page.tsx
│   │   ├── after-sales/
│   │   │   └── page.tsx
│   │   ├── builder-partnerships/
│   │   │   └── page.tsx
│   │   ├── commercial/
│   │   │   └── page.tsx
│   │   ├── home-loans/
│   │   │   └── page.tsx
│   │   ├── investment/
│   │   │   └── page.tsx
│   │   ├── legal/
│   │   │   └── page.tsx
│   │   ├── nri/
│   │   │   └── page.tsx
│   │   ├── loading.tsx
│   │   └── page.tsx
│   ├── showcase/
│   │   └── [slug]/
│   │       ├── layout.tsx
│   │       ├── page.tsx
│   │       └── showcase.css
│   ├── site-map/
│   │   └── page.tsx
│   ├── state-land-portals/
│   │   └── page.tsx
│   ├── subscription/
│   │   └── page.tsx
│   ├── sunteck-beach-residences/
│   │   └── page.tsx
│   ├── terms-and-conditions/
│   │   └── page.tsx
│   ├── tools/
│   │   ├── emi-calculator/
│   │   │   └── page.tsx
│   │   └── qr-generator/
│   │       └── page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   ├── loading.tsx
│   ├── manifest.ts
│   ├── page.tsx
│   ├── robots.ts
│   ├── sitemap.ts
│   └── test-page.tsx
├── assets/
│   └── fonts/
│       ├── Manrope-Bold.ttf
│       ├── Manrope-Regular.ttf
│       ├── Manrope-SemiBold.ttf
│       ├── PlayfairDisplay-Bold.ttf
│       ├── PlayfairDisplay-Regular.ttf
│       └── PlayfairDisplay-SemiBold.ttf
├── components/
│   ├── account/
│   │   ├── delete-account-section.tsx
│   │   ├── profile-image-upload.tsx
│   │   └── profile-phone-field.tsx
│   ├── admin/
│   │   ├── admin-nav.tsx
│   │   ├── agent-detail-page.tsx
│   │   ├── agent-management-page.tsx
│   │   ├── agent-subscription-analytics.tsx
│   │   ├── blog-post-form.tsx
│   │   ├── blog-posts-list.tsx
│   │   ├── buyer-messages-client.tsx
│   │   ├── contacts-list.tsx
│   │   ├── help-articles-page.tsx
│   │   ├── import-export-dialog.tsx
│   │   ├── invoice-management-page.tsx
│   │   ├── leads-list.tsx
│   │   ├── listing-verification-panel.tsx
│   │   ├── payment-management-page.tsx
│   │   ├── property-filters.tsx
│   │   ├── property-review-card.tsx
│   │   ├── quotes-list.tsx
│   │   ├── section-property-editor.tsx
│   │   ├── showcase-internal-note-form.tsx
│   │   ├── showcase-management-page.tsx
│   │   ├── subscription-plan-management-page.tsx
│   │   └── wordpress-blog-editor.tsx
│   ├── agent/
│   │   ├── agent-dashboard-nav.tsx
│   │   └── leads-list.tsx
│   ├── agreements/
│   │   └── agreement-layout.tsx
│   ├── associate/
│   │   ├── agent-invoice-list.tsx
│   │   ├── agent-subscription-page.tsx
│   │   ├── agent-subscription-summary-card.tsx
│   │   ├── associate-card.tsx
│   │   ├── associate-dashboard-nav.tsx
│   │   ├── digital-showcases-panel.tsx
│   │   ├── leads-list.tsx
│   │   └── welcome-benefit-dialog.tsx
│   ├── auth/
│   │   ├── apple-sign-in-button.tsx
│   │   ├── google-sign-in-button.tsx
│   │   ├── list-land-promo.tsx
│   │   ├── msg91-captcha.tsx
│   │   ├── msg91-widget.ts
│   │   ├── otp-code-field.tsx
│   │   ├── phone-number-field.tsx
│   │   ├── phone-otp-login.tsx
│   │   └── use-otp-challenge.ts
│   ├── blog/
│   │   ├── block-editor/
│   │   │   ├── editor-canvas.tsx
│   │   │   ├── floating-toolbar.tsx
│   │   │   ├── index.tsx
│   │   │   └── sidebar-inspector.tsx
│   │   ├── blog-grid.tsx
│   │   ├── editor-toolbar.tsx
│   │   ├── rich-text-editor.tsx
│   │   └── table-of-contents.tsx
│   ├── dashboard/
│   │   ├── dashboard-bottom-nav.tsx
│   │   ├── dashboard-header.tsx
│   │   ├── dashboard-layout-wrapper.tsx
│   │   ├── dashboard-nav.tsx
│   │   ├── dashboard-sidebar.tsx
│   │   ├── page-header.tsx
│   │   └── unified-sidebar.tsx
│   ├── debug/
│   │   └── LinkValidatorDebug.tsx
│   ├── enquiry/
│   │   └── verified-enquiry-form.tsx
│   ├── favorites/
│   │   └── saved-properties-view.tsx
│   ├── forms/
│   │   ├── admin-login-form.tsx
│   │   ├── admin-register-form.tsx
│   │   ├── agent-login-form.tsx
│   │   ├── agent-register-form.tsx
│   │   ├── agreement-checkbox.tsx
│   │   ├── associate-login-form.tsx
│   │   ├── associate-register-form.tsx
│   │   ├── contact-form.tsx
│   │   ├── document-upload-field.tsx
│   │   ├── login-form.tsx
│   │   ├── property-form-multistep.tsx
│   │   ├── property-form-office-space.tsx
│   │   ├── property-form-step-1.tsx
│   │   ├── property-form-step-2.tsx
│   │   ├── property-form-step-3.tsx
│   │   ├── property-form-step-4.tsx
│   │   ├── property-form-wrapper.tsx
│   │   ├── quote-form.tsx
│   │   ├── register-form.tsx
│   │   └── voice-input-button.tsx
│   ├── guides/
│   │   ├── guide-article-card.tsx
│   │   └── guide-ui.tsx
│   ├── help/
│   │   ├── help-center.tsx
│   │   └── help-link.tsx
│   ├── i18n/
│   │   ├── language-provider.tsx
│   │   └── language-toggle.tsx
│   ├── icons/
│   │   └── property-category-icons.tsx
│   ├── land/
│   │   ├── category-faqs.tsx
│   │   ├── land-type-listings.tsx
│   │   └── land-type-page-template.tsx
│   ├── layout/
│   │   ├── bottom-nav.tsx
│   │   ├── custom-head-tags.tsx
│   │   ├── footer.tsx
│   │   ├── frontend-layout.tsx
│   │   ├── head-tags-injector.tsx
│   │   ├── header-search.tsx
│   │   ├── header.tsx
│   │   ├── mega-menu-header.tsx
│   │   ├── navigation-progress.tsx
│   │   ├── page-transition.tsx
│   │   ├── product-mega-menu-content.tsx
│   │   ├── protected-route.tsx
│   │   └── route-prefetcher.tsx
│   ├── location/
│   │   ├── connectivity-section.tsx
│   │   ├── faq-section.tsx
│   │   ├── featured-projects-section.tsx
│   │   ├── index.ts
│   │   ├── location-filter-pills.tsx
│   │   ├── location-rich-hero.tsx
│   │   ├── nearby-infrastructure-section.tsx
│   │   ├── price-trends-section.tsx
│   │   ├── sector-breakdown-section.tsx
│   │   └── why-premium-section.tsx
│   ├── mobile/
│   │   ├── android-app-download-prompt.tsx
│   │   ├── connectivity-recovery-controller.tsx
│   │   ├── hide-in-ios-app.tsx
│   │   ├── median-app-header.tsx
│   │   ├── median-bridge.tsx
│   │   ├── median-home-page.tsx
│   │   ├── median-notification-center.tsx
│   │   ├── median-popular-locations.tsx
│   │   ├── median-promo-carousel.tsx
│   │   ├── median-property-feed.tsx
│   │   ├── offline-connection-screen.tsx
│   │   ├── onesignal-web-push.tsx
│   │   ├── pull-to-refresh.tsx
│   │   ├── push-click-router.tsx
│   │   └── push-identity-sync.tsx
│   ├── pricing/
│   │   └── showcase-plans.tsx
│   ├── property/
│   │   ├── brochure-download.tsx
│   │   ├── compare-toggle.tsx
│   │   ├── compare-tray.tsx
│   │   ├── compare-view.tsx
│   │   ├── developer-projects.tsx
│   │   ├── enquiry-form.tsx
│   │   ├── floor-plan-tabs.tsx
│   │   ├── hero-banner.tsx
│   │   ├── index.ts
│   │   ├── listing-under-review.tsx
│   │   ├── location-connectivity.tsx
│   │   ├── location-hero.tsx
│   │   ├── luxury-property-card.tsx
│   │   ├── master-plan-section.tsx
│   │   ├── office-space-detail-client.tsx
│   │   ├── office-space-details.tsx
│   │   ├── phone-verification.tsx
│   │   ├── project-highlights.tsx
│   │   ├── property-card.tsx
│   │   ├── property-detail-client.tsx
│   │   ├── property-faq.tsx
│   │   ├── property-reviews.tsx
│   │   ├── property-skeleton.tsx
│   │   ├── report-content-dialog.tsx
│   │   ├── special-section.tsx
│   │   ├── units-section.tsx
│   │   ├── verification-badge.tsx
│   │   └── verification-scorecard.tsx
│   ├── rera/
│   │   └── rera-status-badge.tsx
│   ├── search/
│   │   └── search-content.tsx
│   ├── sections/
│   │   ├── advanced-search.tsx
│   │   ├── banner-image.tsx
│   │   ├── banner-slider.tsx
│   │   ├── categories.tsx
│   │   ├── category-chips.tsx
│   │   ├── category-section.tsx
│   │   ├── cta.tsx
│   │   ├── dynamic-sections.tsx
│   │   ├── faqs.tsx
│   │   ├── farm-testimonials.tsx
│   │   ├── featured-developers.tsx
│   │   ├── featured-listings.tsx
│   │   ├── featured-office-spaces.tsx
│   │   ├── featured-video-properties.tsx
│   │   ├── handpicked-selections.tsx
│   │   ├── hero.tsx
│   │   ├── how-it-works.tsx
│   │   ├── investment-opportunities.tsx
│   │   ├── land-types-browse.tsx
│   │   ├── list-your-land.tsx
│   │   ├── luxury-showcase.tsx
│   │   ├── new-properties.tsx
│   │   ├── popular-locations.tsx
│   │   ├── popular-regions.tsx
│   │   ├── popular-states.tsx
│   │   ├── promo-banners.tsx
│   │   ├── property-types.tsx
│   │   ├── recently-viewed.tsx
│   │   ├── recommended-properties.tsx
│   │   ├── recommended-property.tsx
│   │   ├── search-map-promo.tsx
│   │   ├── seller-roadblocks.tsx
│   │   ├── services.tsx
│   │   ├── state-documents.tsx
│   │   ├── state-portal-finder.tsx
│   │   ├── stats-bar.tsx
│   │   ├── testimonials.tsx
│   │   ├── trending-land-properties.tsx
│   │   ├── trending-locations.tsx
│   │   ├── trending-tabs-section.tsx
│   │   ├── trust-highlights.tsx
│   │   ├── unit-converter-promo.tsx
│   │   ├── verified-properties.tsx
│   │   ├── why-choose-us.tsx
│   │   └── youtube-facade.tsx
│   ├── seo/
│   │   └── breadcrumb-json-ld.tsx
│   ├── services/
│   │   └── service-enquiry-form.tsx
│   ├── showcase/
│   │   ├── showcase-enquiry.tsx
│   │   ├── showcase-gallery.tsx
│   │   └── showcase-motion.tsx
│   ├── site-visits/
│   │   ├── admin-site-visits.tsx
│   │   ├── book-visit-dialog.tsx
│   │   └── visits-list.tsx
│   ├── tools/
│   │   ├── bigha-acre-converter.tsx
│   │   └── bigha-acre-guide.tsx
│   ├── ui/
│   │   ├── accordion.tsx
│   │   ├── alert-dialog.tsx
│   │   ├── alert.tsx
│   │   ├── aspect-ratio.tsx
│   │   ├── avatar.tsx
│   │   ├── badge.tsx
│   │   ├── breadcrumb.tsx
│   │   ├── button-group.tsx
│   │   ├── button.tsx
│   │   ├── calendar.tsx
│   │   ├── card.tsx
│   │   ├── carousel.tsx
│   │   ├── chart.tsx
│   │   ├── checkbox.tsx
│   │   ├── collapsible.tsx
│   │   ├── combo-select.tsx
│   │   ├── command.tsx
│   │   ├── context-menu.tsx
│   │   ├── dialog.tsx
│   │   ├── drawer.tsx
│   │   ├── dropdown-menu.tsx
│   │   ├── empty.tsx
│   │   ├── field.tsx
│   │   ├── form.tsx
│   │   ├── hover-card.tsx
│   │   ├── input-group.tsx
│   │   ├── input-otp.tsx
│   │   ├── input.tsx
│   │   ├── item.tsx
│   │   ├── kbd.tsx
│   │   ├── label.tsx
│   │   ├── menubar.tsx
│   │   ├── navigation-menu.tsx
│   │   ├── pagination.tsx
│   │   ├── popover.tsx
│   │   ├── popup-confirm.tsx
│   │   ├── profile-trigger.tsx
│   │   ├── progress.tsx
│   │   ├── radio-group.tsx
│   │   ├── resizable.tsx
│   │   ├── scroll-area.tsx
│   │   ├── select.tsx
│   │   ├── separator.tsx
│   │   ├── sheet.tsx
│   │   ├── sidebar.tsx
│   │   ├── skeleton.tsx
│   │   ├── slider.tsx
│   │   ├── sonner.tsx
│   │   ├── spinner.tsx
│   │   ├── switch.tsx
│   │   ├── table.tsx
│   │   ├── tabs.tsx
│   │   ├── textarea.tsx
│   │   ├── toast-provider.tsx
│   │   ├── toggle-group.tsx
│   │   ├── toggle.tsx
│   │   ├── tooltip.tsx
│   │   ├── use-mobile.tsx
│   │   ├── use-toast.ts
│   │   ├── user-avatar.tsx
│   │   └── whatsapp-button.tsx
│   └── theme-provider.tsx
├── data/
│   ├── Land2Land_Bihar_Land_Guides_Final-8e8790.docx
│   ├── Land2Land_Gujarat_Land_Guides_With_SEO-3e7155.docx
│   ├── Land2Land_Karnataka_Land_Guides_Final-94aa06.docx
│   ├── Land2Land_Punjab_Land_Guides_Final-14b2db.docx
│   ├── Land2Land_Rajasthan_Land_Guides_With_SEO-720d7f.docx
│   ├── Land2Land_Tamil_Nadu_Land_Guides_With_SEO-14bfe9.docx
│   ├── Land2Land_Uttar_Pradesh_Land_Guides_Final-bf8d70.docx
│   ├── golf-course-road-properties.json
│   └── location-content.ts
├── hooks/
│   ├── use-compare.ts
│   ├── use-favorites.ts
│   ├── use-geolocation.ts
│   ├── use-mobile.ts
│   ├── use-mobile.tsx
│   ├── use-recently-viewed.ts
│   ├── use-toast.ts
│   ├── use-voice-search.ts
│   └── useValidateLink.ts
├── lib/
│   ├── i18n/
│   │   ├── google-api.ts
│   │   ├── google-translate.ts
│   │   ├── hindi-typing.ts
│   │   ├── page-translator.ts
│   │   └── shared.ts
│   ├── otp-auth/
│   │   ├── providers/
│   │   │   ├── airtel-client.ts
│   │   │   ├── airtel-spec.ts
│   │   │   ├── airtel.test.ts
│   │   │   ├── airtel.ts
│   │   │   ├── msg91.ts
│   │   │   ├── twilio.ts
│   │   │   ├── two-factor.ts
│   │   │   └── types.ts
│   │   ├── delivery-report.ts
│   │   ├── errors.ts
│   │   ├── index.ts
│   │   ├── log.ts
│   │   └── users.ts
│   ├── admin-audit.test.ts
│   ├── admin-audit.ts
│   ├── admin-bulk.ts
│   ├── admin-permissions.test.ts
│   ├── admin-permissions.ts
│   ├── agent-subscriptions.ts
│   ├── agreement-links.ts
│   ├── api-auth.ts
│   ├── api-client.ts
│   ├── auth.ts
│   ├── automatic-rewards.ts
│   ├── blog-auto-link.ts
│   ├── category-faqs.ts
│   ├── cms.ts
│   ├── cron-auth.test.ts
│   ├── cron-auth.ts
│   ├── dashboard-path.ts
│   ├── db.ts
│   ├── digital-showcases.ts
│   ├── email.ts
│   ├── favorites-local.ts
│   ├── favorites.test.ts
│   ├── favorites.ts
│   ├── firebase.ts
│   ├── head-tag-activity.ts
│   ├── head-tag-validation.test.ts
│   ├── head-tag-validation.ts
│   ├── help-articles.ts
│   ├── help-content.ts
│   ├── imagekit.ts
│   ├── import-export.ts
│   ├── invoices.ts
│   ├── land-guides.ts
│   ├── land-records.test.ts
│   ├── land-records.ts
│   ├── land-types-content.ts
│   ├── lead-followups.test.ts
│   ├── lead-followups.ts
│   ├── link-validator.test.ts
│   ├── link-validator.ts
│   ├── listing-review-effects.ts
│   ├── median-server.ts
│   ├── median.ts
│   ├── models.ts
│   ├── modern-polyfill.js
│   ├── mongodb.ts
│   ├── notifications.ts
│   ├── notify.ts
│   ├── otp.ts
│   ├── phone.test.ts
│   ├── phone.ts
│   ├── property-compare.test.ts
│   ├── property-compare.ts
│   ├── property-validation.ts
│   ├── push-click.test.ts
│   ├── push-click.ts
│   ├── push.test.ts
│   ├── push.ts
│   ├── rate-limit.test.ts
│   ├── rate-limit.ts
│   ├── razorpay-fulfillment.ts
│   ├── razorpay.ts
│   ├── reward-system.ts
│   ├── safe-internal-href.ts
│   ├── saved-searches.test.ts
│   ├── saved-searches.ts
│   ├── schema-markup-generator.ts
│   ├── schemas.ts
│   ├── session-token.ts
│   ├── site-visits.test.ts
│   ├── site-visits.ts
│   ├── slug.ts
│   ├── social-auth.ts
│   ├── subscription-plan-catalog.test.ts
│   ├── subscription-plan-catalog.ts
│   ├── utils-api.ts
│   ├── utils-db.ts
│   └── utils.ts
├── public/
│   ├── banners/
│   │   ├── banner-agricultural.png
│   │   ├── banner-agricultural.webp
│   │   ├── banner-all.png
│   │   ├── banner-all.webp
│   │   ├── banner-commercial.png
│   │   ├── banner-commercial.webp
│   │   ├── banner-farmland.png
│   │   ├── banner-farmland.webp
│   │   ├── banner-industrial.png
│   │   ├── banner-industrial.webp
│   │   ├── banner-residential.png
│   │   ├── banner-residential.webp
│   │   ├── home-mob-banner-1.jpg
│   │   ├── home-mob-banner-1.webp
│   │   ├── home-mob-banner-2.jpg
│   │   ├── home-mob-banner-2.webp
│   │   ├── home-mob-banner-3.jpg
│   │   ├── home-mob-banner-3.webp
│   │   ├── home-mob-banner-4.jpg
│   │   ├── home-mob-banner-4.webp
│   │   ├── home-mob-banner-5.webp
│   │   ├── home-mob-banner-6.webp
│   │   ├── home-mob-banner-7.webp
│   │   ├── land-banner-1.png
│   │   ├── land-banner-2.png
│   │   ├── land-banner-3.png
│   │   └── land-banner-4.png
│   ├── guides/
│   │   ├── bihar-bihar-bhumi-mutation-online-application-status-and-timelines-image-1.png
│   │   ├── bihar-how-to-buy-land-in-bihar-ownership-verification-registration-and-mutation-image-1.png
│   │   ├── bihar-land-registration-charges-in-bihar-2026-stamp-duty-and-fees-image-1.png
│   │   ├── bihar-new-circle-rates-in-bihar-2026-mvr-rules-and-online-valuation-image-1.png
│   │   ├── karnataka-how-to-check-karnataka-land-records-by-survey-number-bhoomi-rtc-guide-image-1.png
│   │   ├── karnataka-how-to-check-land-details-and-registration-charges-in-karnataka-image-1.png
│   │   ├── karnataka-land-conversion-in-karnataka-rules-application-and-status-image-1.png
│   │   ├── karnataka-land-value-in-karnataka-guidance-value-market-price-and-online-valuation-image-1.png
│   │   ├── punjab-punjab-land-measurement-units-marla-kanal-bigha-and-acre-image-1.png
│   │   ├── punjab-types-of-land-in-punjab-soil-land-use-and-revenue-records-image-1.png
│   │   ├── uttar-pradesh-how-to-check-bhu-naksha-in-up-online-plot-maps-and-khasra-details-image-1.png
│   │   ├── uttar-pradesh-how-to-check-land-records-and-registry-charges-in-uttar-pradesh-image-1.png
│   │   └── uttar-pradesh-land-use-change-in-uttar-pradesh-section-80-rules-and-approval-process-image-1.png
│   ├── icons/
│   │   ├── icon-192.jpeg
│   │   ├── icon-192.png
│   │   ├── icon-512.jpeg
│   │   └── icon-512.png
│   ├── images/
│   │   ├── land/
│   │   │   ├── abadi-hero.png
│   │   │   ├── agricultural-hero.png
│   │   │   ├── commercial-hero.png
│   │   │   ├── farmland-hero.png
│   │   │   ├── industrial-hero.png
│   │   │   ├── residential-hero.png
│   │   │   └── vacant-hero.png
│   │   ├── state-guides/
│   │   │   ├── bihar-mahabodhi.png
│   │   │   ├── gujarat.png
│   │   │   ├── haryana.png
│   │   │   ├── karnataka.png
│   │   │   ├── maharashtra.png
│   │   │   ├── punjab.png
│   │   │   ├── rajasthan.png
│   │   │   ├── tamil-nadu.png
│   │   │   ├── telangana.png
│   │   │   └── uttar-pradesh.png
│   │   ├── associate-card-farmland.webp
│   │   ├── fav.png
│   │   ├── hero-farmland-banner.png
│   │   └── logo.png
│   ├── img/
│   │   ├── img215.jpg
│   │   ├── img228.jpg
│   │   ├── img232.jpg
│   │   ├── img238.jpg
│   │   ├── img241.jpg
│   │   ├── img256.jpg
│   │   ├── img288.jpg
│   │   ├── img291.jpg
│   │   ├── img294.jpg
│   │   ├── img351.jpg
│   │   ├── img359.jpg
│   │   ├── img385.jpg
│   │   ├── img388.jpg
│   │   ├── img389.jpg
│   │   ├── img390.jpg
│   │   ├── img394.jpg
│   │   ├── img397.jpg
│   │   ├── img400.jpg
│   │   ├── img403.jpg
│   │   ├── img404.jpg
│   │   ├── img408.jpg
│   │   ├── img411.jpg
│   │   ├── img419.jpg
│   │   ├── img431.jpg
│   │   ├── img441.jpg
│   │   ├── img442.jpg
│   │   ├── img443.jpg
│   │   ├── img444.jpg
│   │   ├── img461.jpg
│   │   ├── img463.jpg
│   │   ├── img469.jpg
│   │   ├── img472.jpg
│   │   ├── img478.jpg
│   │   ├── img482.jpg
│   │   ├── img483.jpg
│   │   ├── img484.jpg
│   │   ├── img491.jpg
│   │   ├── img492.jpg
│   │   ├── img495.jpg
│   │   ├── img498.jpg
│   │   ├── img501.jpg
│   │   ├── img504.jpg
│   │   ├── img507.jpg
│   │   ├── img510.jpg
│   │   ├── img513.jpg
│   │   ├── img517.jpg
│   │   ├── img519.jpg
│   │   ├── img522.jpg
│   │   ├── img523.jpg
│   │   ├── img527.jpg
│   │   ├── img531.jpg
│   │   ├── img534.jpg
│   │   ├── img537.jpg
│   │   ├── img540.jpg
│   │   ├── img541.jpg
│   │   ├── img609.jpg
│   │   ├── img677.jpg
│   │   ├── img747.jpg
│   │   ├── img817.jpg
│   │   ├── img853.jpg
│   │   ├── img860.jpg
│   │   ├── img863.jpg
│   │   ├── img866.jpg
│   │   ├── img869.jpg
│   │   └── img9.jpg
│   ├── land-types/
│   │   ├── abadi.png
│   │   ├── agricultural.png
│   │   ├── commercial.png
│   │   ├── farmland.png
│   │   ├── industrial.png
│   │   ├── na-plot.png
│   │   └── residential.png
│   ├── locations/
│   │   ├── dwarka-expressway.jpg
│   │   ├── golf-course-extension.jpg
│   │   ├── golf-course-road.jpg
│   │   ├── manesar.jpg
│   │   ├── new-gurgaon.jpg
│   │   ├── nh-48.jpg
│   │   ├── sohna.jpg
│   │   └── southern-peripheral-road.jpg
│   ├── regions/
│   │   ├── haryana.png
│   │   ├── maharashtra.png
│   │   ├── mp.png
│   │   ├── punjab.png
│   │   ├── rajasthan.png
│   │   └── up.png
│   ├── testimonials/
│   │   ├── 1.png
│   │   ├── 2.png
│   │   ├── 3.png
│   │   └── 4.png
│   ├── videos/
│   │   ├── ashiana-aaroham.mp4
│   │   ├── elie-saab.mp4
│   │   ├── gic-manesar.mp4
│   │   ├── signature-sarvam.mp4
│   │   ├── silverglades-the-legacy-sector-63a-gurgaon.mp4
│   │   ├── sobha-crescent-sector-63a-gurgaon.mp4
│   │   ├── sunteck-oceonpolis.mp4
│   │   └── tarc-Ishva.mp4
│   ├── OneSignalSDKWorker.js
│   ├── apple-icon.png
│   ├── apple-touch-icon-median.png
│   ├── apple-touch-icon.png
│   ├── banner-agricultural.webp
│   ├── banner-all.webp
│   ├── banner-commercial.webp
│   ├── banner-farmland.webp
│   ├── banner-industrial.webp
│   ├── banner-residential.webp
│   ├── banner-slide-1.png
│   ├── banner-slide-2.png
│   ├── banner-slide-3.png
│   ├── banner-slide-4.png
│   ├── blog-banner.jpg
│   ├── cozy-family-house.png
│   ├── dwarka-expressway-gurugram-modern-properties.jpg
│   ├── executive-apartment-interior-luxury.jpg
│   ├── fav.png
│   ├── favicon-16x16.png
│   ├── favicon-32x32.png
│   ├── favicon-64x64.png
│   ├── favicon.ico
│   ├── golf-course-extension-road-properties.jpg
│   ├── golf-course-road-gurugram-luxury-properties.jpg
│   ├── google2a84e53130347dd4.html
│   ├── google6f4a1e619e90c33a.html
│   ├── googlec8f150c9f14d99a9.html
│   ├── home-banner-1.jpg
│   ├── home-banner-1.webp
│   ├── home-banner-2.jpg
│   ├── home-banner-2.webp
│   ├── home-banner-3.jpg
│   ├── home-banner-3.webp
│   ├── home-banner-4.jpg
│   ├── home-banner-4.webp
│   ├── home-banner-5.webp
│   ├── home-banner-6.webp
│   ├── home-banner-7.webp
│   ├── icon-dark-32x32.png
│   ├── icon-light-32x32.png
│   ├── icon.svg
│   ├── indian-businessman-portrait.png
│   ├── indian-businesswoman-portrait.png
│   ├── land-plot-aerial-view.jpg
│   ├── llms.txt
│   ├── logo.png
│   ├── luxury-modern-real-estate-property-aerial-view-wit.jpg
│   ├── luxury-penthouse-interior-modern-design.jpg
│   ├── luxury-penthouse-interior.png
│   ├── modern-apartment-living.png
│   ├── modern-city-skyline.png
│   ├── modern-luxury-property-aerial-view.jpg
│   ├── modern-luxury-property-exterior-sunset.jpg
│   ├── modern-luxury-villa-exterior-pool.jpg
│   ├── modern-luxury-villa.png
│   ├── modern-office-building.png
│   ├── modern-residential-apartment.png
│   ├── new-gurgaon-properties-development.jpg
│   ├── new-slide-1.png
│   ├── new-slide-2.png
│   ├── new-slide-3.png
│   ├── new-slide-4.png
│   ├── nh-48-highway-properties-gurugram.jpg
│   ├── og-image.png
│   ├── open-book-knowledge.png
│   ├── placeholder-logo.png
│   ├── placeholder-logo.svg
│   ├── placeholder-user.jpg
│   ├── placeholder.jpg
│   ├── placeholder.svg
│   ├── professional-indian-business-executive-portrait.jpg
│   ├── sohna-road-gurugram-properties.jpg
│   ├── southern-peripheral-road-gurugram-properties.jpg
│   ├── village-cta-bg.png
│   └── village-fields-texture.png
├── scripts/
│   ├── find-agent-refs.py
│   ├── find-agent-substrings.py
│   ├── migrate-to-land2land.mjs
│   └── replace-agent-with-associate.py
├── styles/
│   ├── blog-content.css
│   └── globals.css
├── .env.example
├── .gitignore
├── .htaccess
├── LAND2LAND_ENHANCEMENTS.md
├── PAYMENT_PROCESS.md
├── PROJECT_CODEBASE_REFERENCE.md
├── README.md
├── components.json
├── cr.md
├── google2a84e53130347dd4.html
├── google6f4a1e619e90c33a.html
├── googlec8f150c9f14d99a9.html
├── info.php
├── llms.txt
├── md.md
├── middleware.ts
├── next.config.mjs
├── package.json
├── postcss.config.mjs
├── property-detail.png
├── property-details-section.png
├── propety.json
├── tailwind.config.ts
├── test-db-connection.ts
├── tsconfig.json
├── v0-cms.config.ts
├── vercel.json
└── vitest.config.ts
```

## Complete file-by-file reference


One row per tracked file. Source rows list exported declaration names, up to 12 direct imports, and every statically detected function-like declaration, method, constructor, and accessor with source line and parameter signature (signatures longer than 170 characters are shortened with an ellipsis). Other files include type, size, and line count where applicable, plus inferred purpose.

| File | Type / size / lines | Role, exports, imports, functions, and methods |
|---|---|---|
| `.env.example` | EXAMPLE file · 3,589 bytes · 80 lines | Environment variable template (placeholder values only) |
| `.gitignore` | Extensionless/config file · 463 bytes · 34 lines | Project configuration, source, or static asset |
| `.htaccess` | Extensionless/config file · 1,138 bytes · 33 lines | Project configuration, source, or static asset |
| `.v0-cms/guides/bhu-naksha-haryana.md` | Markdown documentation · 8,680 bytes · 97 lines | v0-cms Markdown content entry (land guides collection)<br>title: Haryana Bhu Naksha 2026: View & Download Maps Online<br>status: published |
| `.v0-cms/guides/bihar-bihar-bhumi-mutation-online-application-status-and-timelines.md` | Markdown documentation · 11,377 bytes · 113 lines | v0-cms Markdown content entry (land guides collection)<br>title: Bihar Bhumi Mutation: Online Application, Status and Timelines<br>status: published |
| `.v0-cms/guides/bihar-how-to-buy-land-in-bihar-ownership-verification-registration-and-mutation.md` | Markdown documentation · 12,201 bytes · 124 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Buy Land in Bihar: Ownership Verification, Registration and Mutation<br>status: published |
| `.v0-cms/guides/bihar-land-registration-charges-in-bihar-2026-stamp-duty-and-fees.md` | Markdown documentation · 10,443 bytes · 103 lines | v0-cms Markdown content entry (land guides collection)<br>title: Land Registration Charges in Bihar: 2026 Stamp Duty and Fees<br>status: published |
| `.v0-cms/guides/bihar-new-circle-rates-in-bihar-2026-mvr-rules-and-online-valuation.md` | Markdown documentation · 19,146 bytes · 194 lines | v0-cms Markdown content entry (land guides collection)<br>title: New Circle Rates in Bihar: 2026 MVR Rules and Online Valuation<br>status: published |
| `.v0-cms/guides/buy-agricultural-land-haryana.md` | Markdown documentation · 9,255 bytes · 103 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Buy Agricultural Land in Haryana: Rules & Checklist<br>status: published |
| `.v0-cms/guides/gujarat-1-acre-land-price-in-gujarat-rates-and-jantri-guide.md` | Markdown documentation · 14,148 bytes · 175 lines | v0-cms Markdown content entry (land guides collection)<br>title: 1 Acre Land Price in Gujarat: Rates & Jantri Guide<br>status: published |
| `.v0-cms/guides/gujarat-agricultural-land-conversion-in-gujarat-na-rules-and-fees.md` | Markdown documentation · 14,476 bytes · 173 lines | v0-cms Markdown content entry (land guides collection)<br>title: Agricultural Land Conversion in Gujarat: NA Rules & Fees<br>status: published |
| `.v0-cms/guides/gujarat-agricultural-land-for-sale-in-gujarat-buying-guide.md` | Markdown documentation · 24,027 bytes · 256 lines | v0-cms Markdown content entry (land guides collection)<br>title: Agricultural Land for Sale in Gujarat: Buying Guide<br>status: published |
| `.v0-cms/guides/gujarat-can-non-farmers-buy-agricultural-land-in-gujarat.md` | Markdown documentation · 12,285 bytes · 145 lines | v0-cms Markdown content entry (land guides collection)<br>title: Can Non-Farmers Buy Agricultural Land in Gujarat?<br>status: published |
| `.v0-cms/guides/gujarat-can-rajasthan-farmers-buy-agricultural-land-in-gujarat.md` | Markdown documentation · 14,593 bytes · 193 lines | v0-cms Markdown content entry (land guides collection)<br>title: Can Rajasthan Farmers Buy Agricultural Land in Gujarat?<br>status: published |
| `.v0-cms/guides/gujarat-how-to-sell-agricultural-land-in-gujarat-complete-guide.md` | Markdown documentation · 15,171 bytes · 185 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Sell Agricultural Land in Gujarat: Complete Guide<br>status: published |
| `.v0-cms/guides/gujarat-land-buying-rules-in-gujarat-documents-and-registration.md` | Markdown documentation · 11,808 bytes · 146 lines | v0-cms Markdown content entry (land guides collection)<br>title: Land Buying Rules in Gujarat: Documents & Registration<br>status: published |
| `.v0-cms/guides/gurgaon-circle-rates.md` | Markdown documentation · 14,042 bytes · 214 lines | v0-cms Markdown content entry (land guides collection)<br>title: Circle Rate in Gurgaon 2027: Collector Rates and Stamp Duty<br>status: published |
| `.v0-cms/guides/intkal-haryana.md` | Markdown documentation · 8,290 bytes · 86 lines | v0-cms Markdown content entry (land guides collection)<br>title: Intkal Kya Hota Hai? Meaning and Mutation Status in Haryana<br>status: published |
| `.v0-cms/guides/jamabandi-nakal-haryana.md` | Markdown documentation · 9,187 bytes · 99 lines | v0-cms Markdown content entry (land guides collection)<br>title: Check Jamabandi Online in Haryana by Name: Step-by-Step<br>status: published |
| `.v0-cms/guides/karnataka-how-to-check-karnataka-land-records-by-survey-number-bhoomi-rtc-guide.md` | Markdown documentation · 12,740 bytes · 132 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Check Karnataka Land Records by Survey Number: Bhoomi RTC Guide<br>status: published |
| `.v0-cms/guides/karnataka-how-to-check-land-details-and-registration-charges-in-karnataka.md` | Markdown documentation · 7,035 bytes · 94 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Check Land Details and Registration Charges in Karnataka<br>status: published |
| `.v0-cms/guides/karnataka-land-conversion-in-karnataka-rules-application-and-status.md` | Markdown documentation · 16,281 bytes · 154 lines | v0-cms Markdown content entry (land guides collection)<br>title: Land Conversion in Karnataka: Rules, Application and Status<br>status: published |
| `.v0-cms/guides/karnataka-land-value-in-karnataka-guidance-value-market-price-and-online-valuation.md` | Markdown documentation · 19,292 bytes · 173 lines | v0-cms Markdown content entry (land guides collection)<br>title: Land Value in Karnataka: Guidance Value, Market Price and Online Valuation<br>status: published |
| `.v0-cms/guides/maharashtra-bhu-naksha-maharashtra-search-land-parcel-maps-online.md` | Markdown documentation · 4,502 bytes · 68 lines | v0-cms Markdown content entry (land guides collection)<br>title: Bhu Naksha Maharashtra: Search Land Parcel Maps Online<br>status: published |
| `.v0-cms/guides/maharashtra-how-to-buy-land-in-maharashtra-eligibility-and-legal-checks.md` | Markdown documentation · 18,921 bytes · 195 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Buy Land in Maharashtra: Eligibility & Legal Checks<br>status: published |
| `.v0-cms/guides/maharashtra-how-to-check-maharashtra-land-records-online-mahabhulekh.md` | Markdown documentation · 10,263 bytes · 118 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Check Maharashtra Land Records Online \| Mahabhulekh<br>status: published |
| `.v0-cms/guides/maharashtra-land-valuation-in-maharashtra-asr-and-ready-reckoner-guide.md` | Markdown documentation · 10,627 bytes · 141 lines | v0-cms Markdown content entry (land guides collection)<br>title: Land Valuation in Maharashtra: ASR & Ready Reckoner Guide<br>status: published |
| `.v0-cms/guides/non-farmer-agricultural-land-haryana.md` | Markdown documentation · 9,854 bytes · 88 lines | v0-cms Markdown content entry (land guides collection)<br>title: Can a Non-Farmer Buy Agricultural Land in Haryana?<br>status: published |
| `.v0-cms/guides/punjab-punjab-land-measurement-units-marla-kanal-bigha-and-acre.md` | Markdown documentation · 9,335 bytes · 119 lines | v0-cms Markdown content entry (land guides collection)<br>title: Punjab Land Measurement Units: Marla, Kanal, Bigha & Acre<br>status: published |
| `.v0-cms/guides/punjab-types-of-land-in-punjab-soil-land-use-and-revenue-records.md` | Markdown documentation · 10,415 bytes · 116 lines | v0-cms Markdown content entry (land guides collection)<br>title: Types of Land in Punjab: Soil, Land Use & Revenue Records<br>status: published |
| `.v0-cms/guides/rajasthan-1-acre-land-price-in-rajasthan-dlc-rates-and-buying-costs.md` | Markdown documentation · 11,379 bytes · 151 lines | v0-cms Markdown content entry (land guides collection)<br>title: 1 Acre Land Price in Rajasthan: DLC Rates & Buying Costs<br>status: published |
| `.v0-cms/guides/rajasthan-best-areas-to-buy-large-land-parcels-in-rajasthan.md` | Markdown documentation · 20,797 bytes · 243 lines | v0-cms Markdown content entry (land guides collection)<br>title: Best Areas to Buy Large Land Parcels in Rajasthan<br>status: published |
| `.v0-cms/guides/rajasthan-how-to-buy-land-in-jaipur-locations-rules-and-costs.md` | Markdown documentation · 14,518 bytes · 171 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Buy Land in Jaipur: Locations, Rules & Costs<br>status: published |
| `.v0-cms/guides/rajasthan-land-rates-in-rajasthan-dlc-conversion-and-riico-guide.md` | Markdown documentation · 10,892 bytes · 129 lines | v0-cms Markdown content entry (land guides collection)<br>title: Land Rates in Rajasthan: DLC, Conversion & RIICO Guide<br>status: published |
| `.v0-cms/guides/rajasthan-rajasthan-agricultural-land-purchase-limit-ceiling-rules.md` | Markdown documentation · 11,811 bytes · 168 lines | v0-cms Markdown content entry (land guides collection)<br>title: Rajasthan Agricultural Land Purchase Limit: Ceiling Rules<br>status: published |
| `.v0-cms/guides/tamil-nadu-1-acre-agricultural-land-price-in-tamil-nadu-buying-guide.md` | Markdown documentation · 8,327 bytes · 113 lines | v0-cms Markdown content entry (land guides collection)<br>title: 1 Acre Agricultural Land Price in Tamil Nadu: Buying Guide<br>status: published |
| `.v0-cms/guides/tamil-nadu-10-agricultural-land-portals-in-tamil-nadu-to-explore.md` | Markdown documentation · 14,889 bytes · 182 lines | v0-cms Markdown content entry (land guides collection)<br>title: 10 Agricultural Land Portals in Tamil Nadu to Explore<br>status: published |
| `.v0-cms/guides/tamil-nadu-5-best-areas-to-buy-land-in-tamil-nadu-location-guide.md` | Markdown documentation · 11,129 bytes · 142 lines | v0-cms Markdown content entry (land guides collection)<br>title: 5 Best Areas to Buy Land in Tamil Nadu: Location Guide<br>status: published |
| `.v0-cms/guides/tamil-nadu-agricultural-land-rates-in-tamil-nadu-price-guide.md` | Markdown documentation · 11,339 bytes · 144 lines | v0-cms Markdown content entry (land guides collection)<br>title: Agricultural Land Rates in Tamil Nadu: Price Guide<br>status: published |
| `.v0-cms/guides/tamil-nadu-agricultural-land-registration-fees-in-tamil-nadu.md` | Markdown documentation · 11,651 bytes · 170 lines | v0-cms Markdown content entry (land guides collection)<br>title: Agricultural Land Registration Fees in Tamil Nadu<br>status: published |
| `.v0-cms/guides/tamil-nadu-how-to-buy-agricultural-land-in-tamil-nadu-legal-guide.md` | Markdown documentation · 19,259 bytes · 206 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Buy Agricultural Land in Tamil Nadu: Legal Guide<br>status: published |
| `.v0-cms/guides/tamil-nadu-why-agricultural-land-prices-in-coimbatore-reach-crores.md` | Markdown documentation · 8,512 bytes · 121 lines | v0-cms Markdown content entry (land guides collection)<br>title: Why Agricultural Land Prices in Coimbatore Reach Crores<br>status: published |
| `.v0-cms/guides/telangana-bhu-bharati-telangana-portal-login-and-application-status.md` | Markdown documentation · 9,273 bytes · 109 lines | v0-cms Markdown content entry (land guides collection)<br>title: Bhu Bharati Telangana Portal: Login & Application Status<br>status: published |
| `.v0-cms/guides/telangana-bhu-naksha-telangana-find-land-maps-by-survey-number.md` | Markdown documentation · 9,991 bytes · 132 lines | v0-cms Markdown content entry (land guides collection)<br>title: Bhu Naksha Telangana: Find Land Maps by Survey Number<br>status: published |
| `.v0-cms/guides/telangana-check-land-details-in-telangana-by-survey-number.md` | Markdown documentation · 10,479 bytes · 130 lines | v0-cms Markdown content entry (land guides collection)<br>title: Check Land Details in Telangana by Survey Number<br>status: published |
| `.v0-cms/guides/telangana-how-to-buy-land-in-telangana-buyer-s-checklist.md` | Markdown documentation · 11,172 bytes · 122 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Buy Land in Telangana: Buyer’s Checklist<br>status: published |
| `.v0-cms/guides/telangana-how-to-check-prohibited-land-in-telangana.md` | Markdown documentation · 9,931 bytes · 104 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Check Prohibited Land in Telangana<br>status: published |
| `.v0-cms/guides/telangana-non-agricultural-land-registration-in-telangana.md` | Markdown documentation · 11,143 bytes · 127 lines | v0-cms Markdown content entry (land guides collection)<br>title: Non-Agricultural Land Registration in Telangana<br>status: published |
| `.v0-cms/guides/telangana-section-22-a-lands-in-telangana-rules-and-list-removal.md` | Markdown documentation · 13,975 bytes · 141 lines | v0-cms Markdown content entry (land guides collection)<br>title: Section 22-A Lands in Telangana: Rules & List Removal<br>status: published |
| `.v0-cms/guides/uttar-pradesh-how-to-check-bhu-naksha-in-up-online-plot-maps-and-khasra-details.md` | Markdown documentation · 4,718 bytes · 63 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Check Bhu Naksha in UP: Online Plot Maps and Khasra Details<br>status: published |
| `.v0-cms/guides/uttar-pradesh-how-to-check-land-records-and-registry-charges-in-uttar-pradesh.md` | Markdown documentation · 10,527 bytes · 108 lines | v0-cms Markdown content entry (land guides collection)<br>title: How to Check Land Records and Registry Charges in Uttar Pradesh<br>status: published |
| `.v0-cms/guides/uttar-pradesh-land-use-change-in-uttar-pradesh-section-80-rules-and-approval-process.md` | Markdown documentation · 11,188 bytes · 110 lines | v0-cms Markdown content entry (land guides collection)<br>title: Land Use Change in Uttar Pradesh: Section 80, Rules and Approval Process<br>status: published |
| `LAND2LAND_ENHANCEMENTS.md` | Markdown documentation · 5,413 bytes · 131 lines | Project documentation |
| `PAYMENT_PROCESS.md` | Markdown documentation · 25,352 bytes · 233 lines | Project documentation |
| `PROJECT_CODEBASE_REFERENCE.md` | Markdown documentation · 671,328 bytes · 3,893 lines | Project documentation |
| `README.md` | Markdown documentation · 6,877 bytes · 169 lines | Project documentation |
| `app/[slug]/layout.tsx` | TSX / React · 6,933 bytes · 225 lines | Next.js App Router layout and route metadata<br>imports: next, @/data/location-content<br>exports: generateMetadata, default export<br>functions/methods (6): L51 async function generateMetadata({ params }: { params: Promise<{ slug: string }> }); L107 function generateFAQSchema(slug: string); L117 callback (inline callback)(faq); L129 function generateRealEstateSchema(slug: string); L154 function generateBreadcrumbSchema(slug: string); L184 async function SlugLayout({ children, params, }: { children: React.ReactNode params: Promise<{ slug: string }> }) |
| `app/[slug]/page.tsx` | TSX / React · 29,771 bytes · 723 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, next/link, lucide-react, @/components/ui/button, @/components/ui/skeleton, @/lib/utils, @/components/property/location-hero, @/components/property/luxury-property-card, @/components/ui/whatsapp-button, @/components/layout/header, @/components/layout/footer, … (15 total)<br>exports: default export<br>functions/methods (29): L39 callback fetcher(url: string); L39 callback (inline callback)(res); L164 function SlugPage(); L181 callback (inline callback)(); L187 callback (inline callback)(); L198 callback (inline callback)(); L201 async callback fetchLocationData(); L222 callback buildTypeQueryString(); L230 callback (inline callback)(v); L237 callback (inline callback)(c); L257 callback (inline callback)(); L327 callback (inline callback)(e); L335 callback (inline callback)(opt); L345 callback (inline callback)(); L357 callback (inline callback)(); L375 callback (inline callback)(_, i); L387 callback (inline callback)(property); L393 callback (inline callback)(property); L441 callback (inline callback)(); L454 callback (inline callback)(_, i); L464 callback (inline callback)(); L482 callback (inline callback)(); L598 callback (inline callback)(e); L605 callback (inline callback)(opt); L615 callback (inline callback)(); L629 callback (inline callback)(); L652 callback (inline callback)(_, i); L669 callback (inline callback)(property); L675 callback (inline callback)(property) |
| `app/about/layout.tsx` | TSX / React · 321 bytes · 5 lines | Next.js App Router layout and route metadata<br>imports: @/components/seo/breadcrumb-json-ld<br>exports: default export<br>functions/methods (1): L3 function AboutLayout({ children }: { children: React.ReactNode }) |
| `app/about/loading.tsx` | TSX / React · 571 bytes · 15 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (1): L1 function Loading() |
| `app/about/page.tsx` | TSX / React · 20,533 bytes · 383 lines | Next.js App Router page and route implementation<br>imports: next, next/script, lucide-react, @/components/layout/header, @/components/layout/footer, @/lib/schema-markup-generator<br>exports: metadata, default export<br>functions/methods (9): L68 function AboutPage(); L85 callback (inline callback)(schema, index); L143 callback (inline callback)(item, idx); L243 callback (inline callback)(item, idx); L259 callback (inline callback)(value, idx); L287 callback (inline callback)(item, idx); L305 callback (inline callback)(item, idx); L323 callback (inline callback)(item, idx); L350 callback (inline callback)(item, idx) |
| `app/account/delete/page.tsx` | TSX / React · 4,838 bytes · 101 lines | Next.js App Router page and route implementation<br>imports: next, next/link, lucide-react<br>exports: metadata, default export<br>functions/methods (1): L13 function DeleteAccountInfoPage() |
| `app/admin/agents/[id]/page.tsx` | TSX / React · 445 bytes · 12 lines | Next.js App Router page and route implementation<br>imports: next, @/components/admin/agent-detail-page<br>exports: metadata, default export<br>functions/methods (1): L9 async function AdminAgentDetailsPage({ params }: { params: Promise<{ id: string }> }) |
| `app/admin/agents/page.tsx` | TSX / React · 366 bytes · 11 lines | Next.js App Router page and route implementation<br>imports: next, @/components/admin/agent-management-page<br>exports: metadata, default export<br>functions/methods (1): L9 function AdminAgentsPage() |
| `app/admin/amenities/[id]/edit/page.tsx` | TSX / React · 3,663 bytes · 121 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/dashboard/page-header, @/components/ui/skeleton<br>exports: default export<br>functions/methods (7): L9 function AdminEditAmenityPage(); L20 callback (inline callback)(); L21 async callback loadAmenity(); L36 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L38 callback (inline callback)(prev); L41 async callback handleSubmit(e: React.FormEvent); L114 callback (inline callback)() |
| `app/admin/amenities/new/page.tsx` | TSX / React · 2,719 bytes · 86 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/dashboard/page-header<br>exports: default export<br>functions/methods (5): L8 function AdminAddAmenityPage(); L16 callback handleChange(e: any); L18 callback (inline callback)(prev); L21 async callback handleSubmit(e: any); L79 callback (inline callback)() |
| `app/admin/amenities/page.tsx` | TSX / React · 4,061 bytes · 109 lines | Next.js App Router page and route implementation<br>imports: next/link, @/components/ui/button, lucide-react, react, @/components/admin/import-export-dialog<br>exports: default export<br>functions/methods (7): L8 function AdminAmenitiesPage(); L12 async callback loadAmenities(); L24 callback (inline callback)(); L28 async callback handleDelete(id: string); L33 callback (inline callback)(a); L79 callback (inline callback)(amenity); L94 callback (inline callback)() |
| `app/admin/audit-logs/page.tsx` | TSX / React · 6,578 bytes · 177 lines | Next.js App Router page and route implementation<br>imports: react, lucide-react, @/components/ui/button, @/components/ui/input<br>exports: default export<br>functions/methods (11): L22 function AdminAuditLogsPage(); L32 async callback (inline callback)(); L55 callback (inline callback)(); L76 callback (inline callback)(event); L86 callback (inline callback)(event); L124 callback (inline callback)(entry); L140 callback (inline callback)(); L167 callback (inline callback)(); L167 callback (inline callback)(p); L171 callback (inline callback)(); L171 callback (inline callback)(p) |
| `app/admin/blog/[id]/edit/page.tsx` | TSX / React · 704 bytes · 30 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, @/lib/auth, @/app/blogs/_actions, @/components/admin/wordpress-blog-editor<br>exports: metadata, default export<br>functions/methods (1): L11 async function EditBlogPostPage({ params, }: { params: Promise<{ id: string }> }) |
| `app/admin/blog/graphql/queries.ts` | TypeScript · 1,874 bytes · 101 lines | Route-local helper module (components, server actions, or queries)<br>imports: @apollo/client<br>exports: GET_BLOG_POST, UPDATE_BLOG_POST, DELETE_BLOG_POST, GET_ALL_BLOG_POSTS |
| `app/admin/blog/new/page.tsx` | TSX / React · 447 bytes · 18 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, @/lib/auth, @/components/admin/wordpress-blog-editor<br>exports: metadata, default export<br>functions/methods (1): L10 async function NewBlogPostPage() |
| `app/admin/blog/page.tsx` | TSX / React · 945 bytes · 33 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, @/lib/auth, @/components/admin/blog-posts-list<br>exports: metadata, default export<br>functions/methods (1): L10 async function AdminBlogPage() |
| `app/admin/categories/[id]/edit/page.tsx` | TSX / React · 4,390 bytes · 142 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/dashboard/page-header, @/components/ui/skeleton<br>exports: default export<br>functions/methods (7): L9 function AdminEditCategoryPage(); L21 callback (inline callback)(); L22 async callback loadCategory(); L37 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L39 callback (inline callback)(prev); L48 async callback handleSubmit(e: React.FormEvent); L135 callback (inline callback)() |
| `app/admin/categories/new/page.tsx` | TSX / React · 3,621 bytes · 103 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/dashboard/page-header<br>exports: default export<br>functions/methods (5): L8 function AdminAddCategoryPage(); L17 callback handleChange(e: any); L23 callback (inline callback)(prev); L26 async callback handleSubmit(e: any); L96 callback (inline callback)() |
| `app/admin/categories/page.tsx` | TSX / React · 4,719 bytes · 137 lines | Next.js App Router page and route implementation<br>imports: next/link, @/components/ui/button, lucide-react, react, @/components/admin/import-export-dialog, @/hooks/use-toast, @/components/dashboard/page-header<br>exports: default export<br>functions/methods (7): L10 function AdminCategoriesPage(); L15 async callback loadCategories(); L32 callback (inline callback)(); L36 async callback handleDelete(id: string); L41 callback (inline callback)(c); L107 callback (inline callback)(category); L123 callback (inline callback)() |
| `app/admin/contacts/page.tsx` | TSX / React · 880 bytes · 31 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, @/lib/auth, @/components/admin/contacts-list<br>exports: metadata, default export<br>functions/methods (1): L10 async function ContactsPage() |
| `app/admin/dashboard/page.tsx` | TSX / React · 5,734 bytes · 153 lines | Next.js App Router page and route implementation<br>imports: react, next/link, lucide-react, @/components/dashboard/page-header, @/components/ui/card, @/components/admin/agent-subscription-analytics<br>exports: default export<br>functions/methods (6): L10 function AdminDashboardPage(); L21 callback (inline callback)(); L22 async callback loadStats(); L75 callback (inline callback)(stat); L108 callback (inline callback)(action); L132 callback (inline callback)(config) |
| `app/admin/developers/[id]/edit/page.tsx` | TSX / React · 8,995 bytes · 264 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, lucide-react, @/components/dashboard/page-header, @/components/ui/skeleton, @/lib/notify<br>exports: default export<br>functions/methods (13): L11 function EditDeveloperPage(); L25 callback (inline callback)(); L26 async callback loadDeveloper(); L59 callback handleChange(e: any); L61 callback (inline callback)(prev); L64 async callback handleImageUpload(e: any); L70 callback (inline callback)(e); L89 callback (inline callback)(prev); L105 callback handleRemoveLogo(); L107 callback (inline callback)(prev); L113 async callback handleSubmit(e: any); L203 callback (inline callback)(); L257 callback (inline callback)() |
| `app/admin/developers/new/page.tsx` | TSX / React · 7,430 bytes · 207 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, lucide-react, @/components/dashboard/page-header, @/lib/notify<br>exports: default export<br>functions/methods (11): L10 function AdminAddDeveloperPage(); L22 callback handleChange(e: any); L24 callback (inline callback)(prev); L27 async callback handleImageUpload(e: any); L33 callback (inline callback)(e); L51 callback (inline callback)(prev); L67 callback handleRemoveLogo(); L69 callback (inline callback)(prev); L75 async callback handleSubmit(e: any); L145 callback (inline callback)(); L200 callback (inline callback)() |
| `app/admin/developers/page.tsx` | TSX / React · 5,640 bytes · 134 lines | Next.js App Router page and route implementation<br>imports: next/link, @/components/ui/button, lucide-react, react, @/components/admin/import-export-dialog<br>exports: default export<br>functions/methods (7): L8 function AdminDevelopersPage(); L12 async callback loadDevelopers(); L30 callback (inline callback)(); L34 async callback handleDelete(id: string); L39 callback (inline callback)(d); L90 callback (inline callback)(developer); L116 callback (inline callback)() |
| `app/admin/facilities/[id]/edit/page.tsx` | TSX / React · 3,678 bytes · 121 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/dashboard/page-header, @/components/ui/skeleton<br>exports: default export<br>functions/methods (7): L9 function AdminEditFacilityPage(); L20 callback (inline callback)(); L21 async callback loadFacility(); L36 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L38 callback (inline callback)(prev); L41 async callback handleSubmit(e: React.FormEvent); L114 callback (inline callback)() |
| `app/admin/facilities/new/page.tsx` | TSX / React · 2,725 bytes · 86 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/dashboard/page-header<br>exports: default export<br>functions/methods (5): L8 function AdminAddFacilityPage(); L16 callback handleChange(e: any); L18 callback (inline callback)(prev); L21 async callback handleSubmit(e: any); L79 callback (inline callback)() |
| `app/admin/facilities/page.tsx` | TSX / React · 4,090 bytes · 109 lines | Next.js App Router page and route implementation<br>imports: next/link, @/components/ui/button, lucide-react, react, @/components/admin/import-export-dialog<br>exports: default export<br>functions/methods (7): L8 function AdminFacilitiesPage(); L12 async callback loadFacilities(); L24 callback (inline callback)(); L28 async callback handleDelete(id: string); L33 callback (inline callback)(f); L79 callback (inline callback)(facility); L94 callback (inline callback)() |
| `app/admin/head-tags/page.tsx` | TSX / React · 17,567 bytes · 470 lines | Next.js App Router page and route implementation<br>imports: react, @/components/ui/card, @/components/ui/button, @/components/ui/input, @/components/ui/textarea, @/components/ui/badge, @/components/ui/switch, @/components/ui/label, @/components/ui/select, @/components/ui/table, @/hooks/use-toast, @/components/dashboard/page-header, … (13 total)<br>exports: default export<br>functions/methods (23): L38 function HeadTagsManagementPage(); L52 callback (inline callback)(); L56 async callback fetchTags(); L71 callback validateTag(content: string); L105 async callback handleAddTag(); L139 async callback handleToggleActive(id: string, currentStatus: boolean); L148 callback (inline callback)(tag); L158 async callback handleDelete(id: string); L165 callback (inline callback)(tag); L173 callback copyToClipboard(text: string); L178 callback getTagTypeColor(type: string); L188 callback (inline callback)(t); L262 callback (inline callback)(e); L273 callback (inline callback)(value); L279 callback (inline callback)(type); L296 callback (inline callback)(e); L305 callback (inline callback)(checked); L353 callback (inline callback)(); L368 callback (inline callback)(tag); L415 callback (inline callback)(tag); L420 callback (inline callback)(); L444 callback (inline callback)(); L453 callback (inline callback)() |
| `app/admin/help-articles/page.tsx` | TSX / React · 343 bytes · 11 lines | Next.js App Router page and route implementation<br>imports: next, @/components/admin/help-articles-page<br>exports: metadata, default export<br>functions/methods (1): L9 function AdminHelpArticlesPage() |
| `app/admin/homepage-sections/[id]/loading.tsx` | TSX / React · 52 bytes · 3 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (1): L1 function Loading() |
| `app/admin/homepage-sections/[id]/page.tsx` | TSX / React · 7,167 bytes · 193 lines | Next.js App Router page and route implementation<br>imports: @/components/layout/header, @/components/admin/admin-nav, @/components/admin/section-property-editor, @/components/ui/button, next/link, react, lucide-react<br>exports: default export<br>functions/methods (3): L19 async function SectionHeader({ sectionId }: { sectionId: string }); L35 callback (inline callback)(); L166 async function SectionDetailsPage({ params }: Props) |
| `app/admin/homepage-sections/page.tsx` | TSX / React · 25,231 bytes · 693 lines | Next.js App Router page and route implementation<br>imports: react, @/components/ui/button, @/components/ui/input, @/hooks/use-toast, next/link, lucide-react, @/lib/utils, @/components/dashboard/page-header<br>exports: default export<br>functions/methods (27): L177 function HomepageSectionsPage(); L186 callback (inline callback)(); L190 async callback loadSections(); L214 callback (inline callback)(s, idx); L237 async callback initializeDefaultSections(); L277 async callback toggleActive(id: string, isActive: boolean); L285 callback (inline callback)(s); L301 callback startEditing(section: Section); L307 callback cancelEditing(); L313 async callback saveSection(id: string); L335 callback (inline callback)(s); L367 async callback deleteSection(id: string); L383 callback (inline callback)(s); L458 callback (inline callback)(section); L465 callback (inline callback)(e); L471 callback (inline callback)(e); L512 callback (inline callback)(); L540 callback (inline callback)(); L560 callback (inline callback)(); L577 callback (inline callback)(); L595 callback (inline callback)(section); L601 callback (inline callback)(e); L607 callback (inline callback)(e); L614 callback (inline callback)(); L640 callback (inline callback)(); L663 callback (inline callback)(); L678 callback (inline callback)() |
| `app/admin/import-export/page.tsx` | TSX / React · 9,677 bytes · 255 lines | Next.js App Router page and route implementation<br>imports: react, @/components/ui/button, @/components/ui/card, @/hooks/use-toast, lucide-react<br>exports: default export<br>functions/methods (9): L30 function ImportExportPage(); L36 async callback handleFileSelect(e: React.ChangeEvent<HTMLInputElement>); L66 async callback downloadSample(format: "csv" \| "xlsx"); L106 callback (inline callback)(e); L109 callback (inline callback)(type); L144 callback (inline callback)(); L153 callback (inline callback)(); L210 callback (inline callback)([field, accuracy]); L240 callback (inline callback)(error, idx) |
| `app/admin/invoice-settings/page.tsx` | TSX / React · 400 bytes · 11 lines | Next.js App Router page and route implementation<br>imports: next, @/components/admin/invoice-management-page<br>exports: metadata, default export<br>functions/methods (1): L9 function AdminInvoiceSettingsPage() |
| `app/admin/layout.tsx` | TSX / React · 1,008 bytes · 36 lines | Next.js App Router layout and route metadata<br>imports: react, next, next/navigation, @/lib/auth, @/components/dashboard/dashboard-layout-wrapper<br>exports: dynamic, revalidate, metadata, default export<br>functions/methods (1): L16 async function AdminLayout({ children }: { children: React.ReactNode }) |
| `app/admin/leads/page.tsx` | TSX / React · 987 bytes · 32 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, @/lib/auth, @/components/admin/leads-list<br>exports: metadata, default export<br>functions/methods (1): L11 async function LeadsPage() |
| `app/admin/locations/[id]/edit/page.tsx` | TSX / React · 10,734 bytes · 286 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/ui/input, @/components/ui/label, @/components/ui/textarea, @/components/ui/card, @/components/ui/select, @/components/ui/switch, @/components/ui/skeleton, @/hooks/use-toast, @/components/dashboard/page-header<br>exports: default export<br>functions/methods (17): L18 function EditLocationPage(); L40 callback (inline callback)(); L41 async callback fetchLocation(); L71 async callback handleSubmit(e: React.FormEvent); L150 callback (inline callback)(e); L157 callback (inline callback)(v); L176 callback (inline callback)(e); L184 callback (inline callback)(e); L194 callback (inline callback)(e); L204 callback (inline callback)(e); L214 callback (inline callback)(e); L222 callback (inline callback)(e); L235 callback (inline callback)(e); L243 callback (inline callback)(e); L252 callback (inline callback)(e); L268 callback (inline callback)(v); L276 callback (inline callback)() |
| `app/admin/locations/loading.tsx` | TSX / React · 52 bytes · 3 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (1): L1 function Loading() |
| `app/admin/locations/new/page.tsx` | TSX / React · 8,609 bytes · 220 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/ui/input, @/components/ui/label, @/components/ui/textarea, @/components/ui/card, @/components/ui/select, @/components/ui/switch, @/hooks/use-toast, @/components/dashboard/page-header<br>exports: default export<br>functions/methods (14): L17 function NewLocationPage(); L35 async callback handleSubmit(e: React.FormEvent); L85 callback (inline callback)(e); L93 callback (inline callback)(v); L112 callback (inline callback)(e); L121 callback (inline callback)(e); L132 callback (inline callback)(e); L143 callback (inline callback)(e); L154 callback (inline callback)(e); L163 callback (inline callback)(e); L177 callback (inline callback)(e); L186 callback (inline callback)(e); L202 callback (inline callback)(v); L210 callback (inline callback)() |
| `app/admin/locations/page.tsx` | TSX / React · 7,236 bytes · 184 lines | Next.js App Router page and route implementation<br>imports: react, next/link, @/components/ui/button, @/components/ui/input, @/components/ui/card, @/components/ui/table, @/components/ui/badge, @/hooks/use-toast, @/components/dashboard/page-header, lucide-react, next/navigation<br>exports: default export<br>functions/methods (7): L26 function AdminLocationsPage(); L33 async callback fetchLocations(); L47 callback (inline callback)(); L51 async callback handleDelete(id: string); L97 callback (inline callback)(e); L129 callback (inline callback)(location); L168 callback (inline callback)() |
| `app/admin/login/page.tsx` | TSX / React · 1,589 bytes · 42 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, @/components/forms/admin-login-form, next/link<br>exports: metadata, default export<br>functions/methods (1): L12 function AdminLoginPage() |
| `app/admin/messages/page.tsx` | TSX / React · 928 bytes · 31 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, @/lib/auth, @/components/admin/buyer-messages-client<br>exports: metadata, default export<br>functions/methods (1): L11 async function AdminMessagesPage() |
| `app/admin/page.tsx` | TSX / React · 115 bytes · 5 lines | Next.js App Router page and route implementation<br>imports: next/navigation<br>exports: default export<br>functions/methods (1): L3 function AdminPage() |
| `app/admin/payments/page.tsx` | TSX / React · 386 bytes · 11 lines | Next.js App Router page and route implementation<br>imports: next, @/components/admin/payment-management-page<br>exports: metadata, default export<br>functions/methods (1): L9 function AdminPaymentsPage() |
| `app/admin/properties/[id]/edit/page.tsx` | TSX / React · 3,584 bytes · 118 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/forms/property-form-multistep, @/hooks/use-toast, @/components/dashboard/page-header, @/components/ui/skeleton<br>exports: default export<br>functions/methods (3): L10 function AdminEditPropertyPage(); L19 callback (inline callback)(); L20 async callback fetchProperty() |
| `app/admin/properties/new/page.tsx` | TSX / React · 514 bytes · 18 lines | Next.js App Router page and route implementation<br>imports: @/components/forms/property-form-multistep, @/components/dashboard/page-header<br>exports: default export<br>functions/methods (1): L6 function AdminAddPropertyPage() |
| `app/admin/properties/page.tsx` | TSX / React · 13,286 bytes · 341 lines | Next.js App Router page and route implementation<br>imports: react, next/link, @/components/ui/button, lucide-react, @/components/admin/import-export-dialog, @/hooks/use-toast, @/components/admin/property-filters, @/components/dashboard/page-header, @/lib/utils<br>exports: default export<br>functions/methods (19): L13 function AdminPropertiesPage(); L21 callback buildQuery(filters: any); L36 async callback loadProperties(newFilters = filters); L46 callback (inline callback)(p: any); L67 callback (inline callback)(); L72 callback handleFilterChange(newFilters: any); L77 async callback handleDelete(id: string, showConfirm = true); L88 callback (inline callback)(p); L94 callback (inline callback)(); L113 async callback handleBulkDelete(); L145 async callback handleRegenerateSlugs(); L182 callback (inline callback)(); L232 callback (inline callback)(e); L232 callback (inline callback)(p); L271 callback (inline callback)(property: any); L279 callback (inline callback)(e); L283 callback (inline callback)(id); L294 callback (inline callback)(e); L325 callback (inline callback)() |
| `app/admin/properties/review/page.tsx` | TSX / React · 9,741 bytes · 247 lines | Next.js App Router page and route implementation<br>imports: react, lucide-react, @/components/admin/property-review-card, @/components/ui/button, @/components/ui/checkbox, @/components/ui/textarea, @/components/ui/dialog<br>exports: default export<br>functions/methods (28): L15 function AdminReviewQueuePage(); L26 async callback (inline callback)(status: Tab); L40 callback (inline callback)(); L44 callback (inline callback)(p); L45 callback nameFor(id: string); L45 callback (inline callback)(p); L47 callback toggle(id: string); L48 callback (inline callback)(prev); L55 async callback submitBulk(); L70 callback (inline callback)(r); L71 callback (inline callback)(r); L72 callback (inline callback)(r); L85 callback handleReviewed(id: string); L86 callback (inline callback)(prev); L92 callback (inline callback)(prev); L92 callback (inline callback)(p); L117 callback (inline callback)(t); L123 callback (inline callback)(); L165 callback (inline callback)(checked); L166 callback (inline callback)(p); L173 callback (inline callback)(); L176 callback (inline callback)(); L182 callback (inline callback)(property); L188 callback (inline callback)(); L200 callback (inline callback)(open); L215 callback (inline callback)(event); L223 callback (inline callback)(failure); L231 callback (inline callback)() |
| `app/admin/quotes/page.tsx` | TSX / React · 858 bytes · 31 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, @/lib/auth, @/components/admin/quotes-list<br>exports: metadata, default export<br>functions/methods (1): L10 async function QuotesPage() |
| `app/admin/register/page.tsx` | TSX / React · 2,506 bytes · 54 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, @/components/forms/admin-register-form, next/link<br>exports: metadata, default export<br>functions/methods (1): L12 function AdminRegisterPage() |
| `app/admin/rera-requests/[id]/page.tsx` | TSX / React · 22,359 bytes · 578 lines | Next.js App Router page and route implementation<br>imports: next/link, react, @/components/ui/button, @/components/ui/textarea, @/components/ui/dialog, lucide-react, @/components/rera/rera-status-badge, @/lib/models<br>exports: default export<br>functions/methods (44): L44 function formatDate(d: string \| Date \| undefined); L55 function AdminReraDetailPage({ params }: { params: Promise<{ id: string }> }); L77 async callback load(); L94 callback (inline callback)(); L99 async callback patch(payload: Record<string, unknown>); L124 async callback requestDocuments(); L126 callback (inline callback)(d); L127 callback (inline callback)(d); L139 async callback approve(); L147 async callback reject(); L173 callback (inline callback)(d); L256 callback (inline callback)(d); L276 callback (inline callback)(d); L281 callback (inline callback)(d); L282 callback (inline callback)(d); L310 callback (inline callback)(item, idx); L317 callback (inline callback)(e); L318 callback (inline callback)(prev); L319 callback (inline callback)(d, i); L328 callback (inline callback)(e); L329 callback (inline callback)(prev); L330 callback (inline callback)(d, i); L340 callback (inline callback)(e); L341 callback (inline callback)(prev); L342 callback (inline callback)(d, i); L354 callback (inline callback)(); L354 callback (inline callback)(prev); L354 callback (inline callback)(_, i); L367 callback (inline callback)(); L368 callback (inline callback)(prev); L378 callback (inline callback)(e); L405 callback (inline callback)(s); L415 callback (inline callback)(); L425 callback (inline callback)(); L434 callback (inline callback)(); L448 callback (inline callback)(e); L457 callback (inline callback)(); L469 callback (inline callback)(ev, idx); L510 callback (inline callback)(e); L516 callback (inline callback)(); L538 callback (inline callback)(e); L544 callback (inline callback)(); L558 function BackLink(); L570 function Detail({ label, value }: { label: string; value?: string }) |
| `app/admin/rera-requests/page.tsx` | TSX / React · 5,520 bytes · 140 lines | Next.js App Router page and route implementation<br>imports: next/link, react, lucide-react, @/components/rera/rera-status-badge, @/lib/models<br>exports: default export<br>functions/methods (6): L20 function AdminReraQueuePage(); L26 async callback (inline callback)(status: Tab); L43 callback (inline callback)(); L64 callback (inline callback)(t); L70 callback (inline callback)(); L102 callback (inline callback)(r) |
| `app/admin/reviews/page.tsx` | TSX / React · 4,933 bytes · 130 lines | Next.js App Router page and route implementation<br>imports: react, lucide-react, @/components/ui/button<br>exports: default export<br>functions/methods (11): L6 function AdminReviewsPage(); L10 callback (inline callback)(); L11 async callback loadReviews(); L26 async callback handleApprove(id: string); L34 callback (inline callback)(r); L41 async callback handleReject(id: string); L45 callback (inline callback)(r); L85 callback (inline callback)(review); L90 callback (inline callback)(_, i); L107 callback (inline callback)(); L116 callback (inline callback)() |
| `app/admin/reward-center/automatic/page.tsx` | TSX / React · 12,068 bytes · 84 lines | Next.js App Router page and route implementation<br>imports: react, swr, lucide-react, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/input, @/components/ui/label, @/components/ui/textarea<br>exports: default export<br>functions/methods (17): L16 async callback fetcher(url: string); L24 function AutomaticRewardManagementPage(); L30 async function createTask(event: React.FormEvent<HTMLFormElement>); L41 async function updateTask(task: AutomaticTask, patch: Record<string, unknown>); L51 callback (inline callback)(); L56 callback (inline callback)(e); L57 callback (inline callback)(e); L58 callback (inline callback)(e); L59 callback (inline callback)(e); L60 callback (inline callback)(e); L61 callback (inline callback)(e); L62 callback (inline callback)(e); L67 callback (inline callback)(task); L70 callback (inline callback)(event); L77 callback (inline callback)(); L78 callback (inline callback)(entry); L78 callback (inline callback)(user) |
| `app/admin/reward-center/page.tsx` | TSX / React · 10,256 bytes · 88 lines | Next.js App Router page and route implementation<br>imports: react, swr, lucide-react, @/components/ui/button, @/components/ui/card, @/components/ui/input, @/components/ui/label, @/components/ui/textarea, @/components/ui/badge<br>exports: default export<br>functions/methods (22): L16 function AdminRewardCenterPage(); L17 async callback (inline callback)(url: string); L22 async callback (inline callback)(url: string); L34 async callback load(); L36 async function createTask(event: React.FormEvent<HTMLFormElement>); L47 async function taskStatus(task: RewardTask, status: "active" \| "paused" \| "archived"); L57 async function review(item: Submission, action: "approved" \| "rejected" \| "revision_requested"); L69 callback (inline callback)(); L73 callback (inline callback)(e); L74 callback (inline callback)(e); L75 callback (inline callback)(e); L76 callback (inline callback)(e); L77 callback (inline callback)(e); L78 callback (inline callback)(e); L82 callback (inline callback)(item); L82 callback (inline callback)(url); L82 callback (inline callback)(); L82 callback (inline callback)(); L82 callback (inline callback)(); L85 callback (inline callback)(task); L85 callback (inline callback)(); L85 callback (inline callback)() |
| `app/admin/rewards/page.tsx` | TSX / React · 9,174 bytes · 87 lines | Next.js App Router page and route implementation<br>imports: react, swr, next/link, lucide-react, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/input, @/components/ui/label<br>exports: default export<br>functions/methods (19): L17 function AdminRewardsPage(); L18 async callback (inline callback)(url: string); L23 async callback (inline callback)(url: string); L28 async callback (inline callback)(url: string); L40 callback (inline callback)(); L44 async callback load(); L46 async function saveSettings(event: React.FormEvent<HTMLFormElement>); L56 async function adjust(account: Account, action: "grant" \| "deduct"); L70 async function redeem(item: Redemption, action: "approve" \| "reject"); L81 callback (inline callback)(); L83 callback (inline callback)(e); L83 callback (inline callback)(e); L83 callback (inline callback)(e); L84 callback (inline callback)(item); L84 callback (inline callback)(); L84 callback (inline callback)(); L85 callback (inline callback)(account); L85 callback (inline callback)(); L85 callback (inline callback)() |
| `app/admin/rewards/welcome-benefit/page.tsx` | TSX / React · 5,831 bytes · 111 lines | Next.js App Router page and route implementation<br>imports: react, swr, next/link, lucide-react, @/components/ui/button, @/components/ui/card, @/components/ui/checkbox, @/components/ui/input, @/components/ui/label<br>exports: default export<br>functions/methods (10): L19 async callback fetcher(url: string); L25 function WelcomeBenefitSettingsPage(); L31 callback (inline callback)(); L35 async function save(event: FormEvent<HTMLFormElement>); L79 callback (inline callback)(checked); L79 callback (inline callback)(current); L92 callback (inline callback)(event); L92 callback (inline callback)(current); L96 callback (inline callback)(checked); L96 callback (inline callback)(current) |
| `app/admin/seo/loading.tsx` | TSX / React · 52 bytes · 3 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (1): L1 function Loading() |
| `app/admin/seo/page.tsx` | TSX / React · 26,575 bytes · 598 lines | Next.js App Router page and route implementation<br>imports: next/navigation, react, next/link, @/components/ui/card, @/components/ui/tabs, @/components/ui/button, @/components/ui/input, @/components/ui/badge, @/components/ui/table, @/hooks/use-toast, @/components/dashboard/page-header, lucide-react<br>exports: default export, Loading<br>functions/methods (15): L41 function SEOManagementPage(); L50 callback (inline callback)(); L51 async callback fetchData(); L77 async callback handleDelete(id: string); L83 callback (inline callback)(p); L91 callback (inline callback)(p); L211 callback (inline callback)(); L234 callback (inline callback)(page); L293 callback (inline callback)(e); L324 callback (inline callback)(page); L372 callback (inline callback)(); L572 callback (inline callback)(p); L573 callback (inline callback)(p); L575 callback (inline callback)(item, i); L596 function Loading() |
| `app/admin/seo/pages/[id]/edit/page.tsx` | TSX / React · 10,894 bytes · 291 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/ui/input, @/components/ui/label, @/components/ui/textarea, @/components/ui/card, @/components/ui/select, @/components/ui/skeleton, @/hooks/use-toast, @/components/dashboard/page-header<br>exports: default export<br>functions/methods (16): L17 function EditSEOPage(); L38 callback (inline callback)(); L39 async callback fetchPage(); L68 async callback handleSubmit(e: React.FormEvent); L145 callback (inline callback)(e); L152 callback (inline callback)(v); L171 callback (inline callback)(e); L180 callback (inline callback)(e); L190 callback (inline callback)(e); L207 callback (inline callback)(e); L215 callback (inline callback)(e); L224 callback (inline callback)(e); L242 callback (inline callback)(e); L248 callback (inline callback)(v); L271 callback (inline callback)(e); L283 callback (inline callback)() |
| `app/admin/seo/pages/new/loading.tsx` | TSX / React · 52 bytes · 3 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (1): L1 function Loading() |
| `app/admin/seo/pages/new/page.tsx` | TSX / React · 12,041 bytes · 348 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/ui/input, @/components/ui/label, @/components/ui/textarea, @/components/ui/card, @/components/ui/select, @/hooks/use-toast, @/components/dashboard/page-header, ./loading<br>exports: default export<br>functions/methods (16): L17 function NewSEOPageForm(); L113 callback handleLoadTemplate(); L120 async callback handleSubmit(e: React.FormEvent); L171 callback (inline callback)(e); L179 callback (inline callback)(v); L198 callback (inline callback)(e); L208 callback (inline callback)(e); L219 callback (inline callback)(e); L237 callback (inline callback)(e); L245 callback (inline callback)(e); L254 callback (inline callback)(e); L272 callback (inline callback)(e); L279 callback (inline callback)(v); L309 callback (inline callback)(e); L324 callback (inline callback)(); L332 function NewSEOPage() |
| `app/admin/showcases/[id]/page.tsx` | TSX / React · 7,772 bytes · 45 lines | Next.js App Router page and route implementation<br>imports: next/image, next/link, next/navigation, lucide-react, mongodb, @/lib/auth, @/lib/mongodb, @/components/ui/badge, @/components/ui/button, @/components/admin/showcase-internal-note-form<br>exports: dynamic, default export<br>functions/methods (6): L15 async function AdminShowcaseDetailPage({ params }: Props); L37 callback (inline callback)([label, value]); L37 callback (inline callback)(image: string, index: number); L40 callback (inline callback)([label, value]); L43 callback (inline callback)(event: any, index: number); L43 callback (inline callback)(note: any, index: number) |
| `app/admin/showcases/page.tsx` | TSX / React · 168 bytes · 5 lines | Next.js App Router page and route implementation<br>imports: @/components/admin/showcase-management-page<br>exports: default export<br>functions/methods (1): L3 function AdminShowcasesRoute() |
| `app/admin/site-visits/page.tsx` | TSX / React · 493 bytes · 15 lines | Next.js App Router page and route implementation<br>imports: @/components/site-visits/admin-site-visits<br>exports: default export<br>functions/methods (1): L3 function AdminSiteVisitsPage() |
| `app/admin/states/[id]/edit/page.tsx` | TSX / React · 3,780 bytes · 128 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/dashboard/page-header, @/components/ui/skeleton<br>exports: default export<br>functions/methods (7): L9 function AdminEditStatePage(); L20 callback (inline callback)(); L21 async callback loadState(); L36 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L38 callback (inline callback)(prev); L47 async callback handleSubmit(e: React.FormEvent); L121 callback (inline callback)() |
| `app/admin/states/new/page.tsx` | TSX / React · 2,791 bytes · 90 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/dashboard/page-header<br>exports: default export<br>functions/methods (5): L8 function AdminAddStatePage(); L16 callback handleChange(e: any); L22 callback (inline callback)(prev); L25 async callback handleSubmit(e: any); L83 callback (inline callback)() |
| `app/admin/states/page.tsx` | TSX / React · 3,985 bytes · 109 lines | Next.js App Router page and route implementation<br>imports: next/link, @/components/ui/button, lucide-react, react, @/components/admin/import-export-dialog<br>exports: default export<br>functions/methods (7): L8 function AdminStatesPage(); L12 async callback loadStates(); L24 callback (inline callback)(); L28 async callback handleDelete(id: string); L33 callback (inline callback)(s); L79 callback (inline callback)(state); L94 callback (inline callback)() |
| `app/admin/subscription-plans/page.tsx` | TSX / React · 410 bytes · 11 lines | Next.js App Router page and route implementation<br>imports: next, @/components/admin/subscription-plan-management-page<br>exports: metadata, default export<br>functions/methods (1): L9 function AdminSubscriptionPlansPage() |
| `app/admin/tickets/[id]/page.tsx` | TSX / React · 13,322 bytes · 343 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, next/link, @/components/ui/button, @/components/ui/skeleton, lucide-react<br>exports: default export<br>functions/methods (10): L21 function AdminTicketDetailPage(); L31 callback (inline callback)(); L32 async callback loadTicket(); L48 async callback handleSubmitReply(e: React.FormEvent); L78 callback getPriorityColor(priority: string); L88 callback getStatusColor(status: string); L98 callback getStatusIcon(status: string); L248 callback (inline callback)(reply: any, index: number); L298 callback (inline callback)(e); L313 callback (inline callback)(e) |
| `app/admin/tickets/[id]/reply/page.tsx` | TSX / React · 4,229 bytes · 127 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/ui/button, @/components/dashboard/page-header, @/components/ui/skeleton<br>exports: default export<br>functions/methods (8): L9 function AdminTicketReplyPage(); L21 callback (inline callback)(); L22 async callback loadTicket(); L27 callback (inline callback)(prev); L38 callback handleChange(e: any); L40 callback (inline callback)(prev); L43 async callback handleSubmit(e: any); L120 callback (inline callback)() |
| `app/admin/tickets/page.tsx` | TSX / React · 8,984 bytes · 210 lines | Next.js App Router page and route implementation<br>imports: next/link, react, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (14): L8 function AdminTicketsPage(); L13 callback (inline callback)(); L14 async callback loadTickets(); L29 callback getPriorityColor(priority: string); L39 callback getStatusColor(status: string); L49 callback getStatusIcon(status: string); L64 callback (inline callback)(t); L65 callback (inline callback)(t); L66 callback (inline callback)(t); L67 callback (inline callback)(t); L70 callback (inline callback)(t); L138 callback (inline callback)(tab); L141 callback (inline callback)(); L165 callback (inline callback)(ticket) |
| `app/admin/users/page.tsx` | TSX / React · 24,216 bytes · 578 lines | Next.js App Router page and route implementation<br>imports: react, lucide-react, @/components/ui/button, @/components/ui/user-avatar, @/lib/notify<br>exports: default export<br>functions/methods (36): L20 function AdminUsersPage(); L40 callback resetForm(); L45 async callback handleAddUser(e: React.FormEvent); L67 callback (inline callback)(prev); L82 async callback (inline callback)(showRefreshIndicator = false); L102 callback (inline callback)(); L106 callback handleRefresh(); L111 async callback handleDelete(userId: string, username: string); L122 callback (inline callback)(u); L134 callback (inline callback)(user); L146 callback (inline callback)(u); L149 callback formatPhone(phone?: string); L159 callback getUserTypeBadge(type: string); L192 callback (inline callback)(); L209 callback (inline callback)(e); L218 callback (inline callback)(); L231 callback (inline callback)(); L240 callback (inline callback)(type); L243 callback (inline callback)(); L320 callback (inline callback)(); L330 callback (inline callback)(user); L387 callback (inline callback)(); L411 callback (inline callback)(u); L417 callback (inline callback)(u); L423 callback (inline callback)(u); L435 callback (inline callback)(); L439 callback (inline callback)(e); L453 callback (inline callback)(); L471 callback (inline callback)(e); L485 callback (inline callback)(e); L499 callback (inline callback)(e); L514 callback (inline callback)(e); L520 callback (inline callback)(); L536 callback (inline callback)(e); L539 callback (inline callback)(type); L553 callback (inline callback)() |
| `app/agent/dashboard/page.tsx` | TSX / React · 8,458 bytes · 173 lines | Next.js App Router page and route implementation<br>imports: react, next/link, @/components/associate/agent-subscription-summary-card<br>exports: default export<br>functions/methods (7): L8 function AssociateDashboardPage(); L25 callback (inline callback)(); L26 async callback loadData(); L48 callback (inline callback)(sum: number, review: any); L54 callback (inline callback)(property: any); L55 callback (inline callback)(property: any); L62 callback (inline callback)(submission: any) |
| `app/agent/layout.tsx` | TSX / React · 936 bytes · 32 lines | Next.js App Router layout and route metadata<br>imports: react, next, next/navigation, @/lib/auth, @/components/dashboard/dashboard-layout-wrapper<br>exports: dynamic, revalidate, metadata, default export<br>functions/methods (1): L16 async function AssociateLayout({ children }: { children: React.ReactNode }) |
| `app/agent/leads/page.tsx` | TSX / React · 1,029 bytes · 32 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, @/lib/auth, @/components/associate/leads-list<br>exports: metadata, default export<br>functions/methods (1): L11 async function AssociateLeadsPage() |
| `app/agent/login/page.tsx` | TSX / React · 1,879 bytes · 48 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, @/components/forms/associate-login-form, next/link<br>exports: metadata, default export<br>functions/methods (1): L12 function AssociateLoginPage() |
| `app/agent/profile/page.tsx` | TSX / React · 5,001 bytes · 144 lines | Next.js App Router page and route implementation<br>imports: react, @/components/ui/button, @/components/ui/input, lucide-react, @/components/account/profile-image-upload, @/components/account/delete-account-section, @/components/account/profile-phone-field<br>exports: default export<br>functions/methods (7): L13 function AssociateProfilePage(); L20 callback (inline callback)(); L21 async callback loadUser(); L45 async callback handleSubmit(e: React.FormEvent); L125 callback (inline callback)(phone); L126 callback (inline callback)(prev); L127 callback (inline callback)(prev: any) |
| `app/agent/properties/[id]/edit/page.tsx` | TSX / React · 1,872 bytes · 60 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/forms/property-form-wrapper, @/components/forms/property-form-multistep<br>exports: default export<br>functions/methods (3): L8 function EditPropertyPage({ params }: { params: Promise<{ id: string }> }); L14 callback (inline callback)(); L15 async callback loadProperty() |
| `app/agent/properties/new/page.tsx` | TSX / React · 490 bytes · 15 lines | Next.js App Router page and route implementation<br>imports: @/components/forms/property-form-wrapper, @/components/forms/property-form-multistep<br>exports: default export<br>functions/methods (1): L6 function AssociateAddPropertyPage() |
| `app/agent/properties/page.tsx` | TSX / React · 10,226 bytes · 243 lines | Next.js App Router page and route implementation<br>imports: next/link, @/components/ui/button, lucide-react, react, @/lib/utils<br>exports: default export<br>functions/methods (14): L21 function getReviewStatus(p: any); L34 function AssociatePropertiesPage(); L39 callback (inline callback)(); L45 callback (inline callback)(); L46 async callback loadProperties(); L61 async callback handleDelete(id: string); L66 callback (inline callback)(p); L76 callback (inline callback)(p); L77 callback (inline callback)(p); L78 callback (inline callback)(p); L100 callback (inline callback)(); L122 callback (inline callback)(s); L158 callback (inline callback)(property); L207 callback (inline callback)() |
| `app/agent/register/page.tsx` | TSX / React · 1,612 bytes · 42 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, @/components/forms/associate-register-form, next/link<br>exports: metadata, default export<br>functions/methods (1): L12 function AssociateRegisterPage() |
| `app/agent/rera/[id]/page.tsx` | TSX / React · 11,341 bytes · 303 lines | Next.js App Router page and route implementation<br>imports: next/link, react, @/components/ui/button, lucide-react, @/components/rera/rera-status-badge, @/components/forms/document-upload-field, @/lib/models<br>exports: default export<br>functions/methods (14): L25 function formatDate(d: string \| Date \| undefined); L36 function AssociateReraDetailPage({ params }: { params: Promise<{ id: string }> }); L46 async callback load(); L67 callback (inline callback)(); L72 async callback submitDocuments(); L78 callback (inline callback)(d); L79 callback (inline callback)(d); L123 callback (inline callback)(d); L124 callback (inline callback)(d); L200 callback (inline callback)(d); L206 callback (inline callback)(file); L207 callback (inline callback)(prev); L266 callback (inline callback)(ev, idx); L295 function Detail({ label, value }: { label: string; value?: string }) |
| `app/agent/rera/new/page.tsx` | TSX / React · 11,503 bytes · 322 lines | Next.js App Router page and route implementation<br>imports: next/link, react, next/navigation, @/components/ui/button, lucide-react, @/lib/models<br>exports: default export<br>functions/methods (20): L23 function NewReraRequestPage(); L43 callback (inline callback)(); L44 async callback load(); L61 callback set(key: keyof typeof form, value: string); L62 callback (inline callback)(prev); L65 callback onSelectListing(id: string); L67 callback (inline callback)(x); L74 async callback handleSubmit(e: React.FormEvent); L151 callback (inline callback)(e); L156 callback (inline callback)(l); L178 callback (inline callback)(e); L190 callback (inline callback)(e); L194 callback (inline callback)(t); L208 callback (inline callback)(e); L221 callback (inline callback)(e); L234 callback (inline callback)(e); L247 callback (inline callback)(e); L266 callback (inline callback)(e); L278 callback (inline callback)(e); L290 callback (inline callback)(e) |
| `app/agent/rera/page.tsx` | TSX / React · 5,219 bytes · 129 lines | Next.js App Router page and route implementation<br>imports: next/link, react, @/components/ui/button, lucide-react, @/components/rera/rera-status-badge, @/lib/models<br>exports: default export<br>functions/methods (5): L10 function AssociateReraPage(); L14 callback (inline callback)(); L15 async callback load(); L32 callback (inline callback)(r); L92 callback (inline callback)(r) |
| `app/agent/reviews/page.tsx` | TSX / React · 5,266 bytes · 126 lines | Next.js App Router page and route implementation<br>imports: lucide-react, react<br>exports: default export<br>functions/methods (8): L6 function AssociateReviewsPage(); L10 callback (inline callback)(); L11 async callback loadReviews(); L26 callback (inline callback)(sum, r); L48 callback (inline callback)(_, i); L78 callback (inline callback)(r); L97 callback (inline callback)(review); L101 callback (inline callback)(_, i) |
| `app/agent/subscription/page.tsx` | TSX / React · 368 bytes · 11 lines | Next.js App Router page and route implementation<br>imports: next, @/components/associate/agent-subscription-page<br>exports: metadata, default export<br>functions/methods (1): L9 function AgentSubscriptionAliasPage() |
| `app/agent/tickets/[id]/page.tsx` | TSX / React · 11,921 bytes · 310 lines | Next.js App Router page and route implementation<br>imports: next/link, react, next/navigation, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (11): L31 function AssociateTicketDetailPage(); L39 callback (inline callback)(); L43 async callback loadTicket(); L55 async callback handleSubmitReply(e: React.FormEvent); L77 callback getPriorityColor(priority: string); L87 callback getStatusColor(status: string); L97 callback getStatusIcon(status: string); L112 callback getAllReplies(); L132 callback (inline callback)(a, b); L226 callback (inline callback)(reply); L282 callback (inline callback)(e) |
| `app/agent/tickets/page.tsx` | TSX / React · 11,999 bytes · 276 lines | Next.js App Router page and route implementation<br>imports: next/link, react, @/components/ui/button, lucide-react, @/components/ui/dialog<br>exports: default export<br>functions/methods (16): L15 function AssociateTicketsPage(); L27 callback (inline callback)(); L31 async callback loadTickets(); L43 async callback handleSubmit(e: React.FormEvent); L64 callback (inline callback)(t); L65 callback (inline callback)(t); L66 callback (inline callback)(t); L68 callback getStatusIcon(status: string); L82 callback getPriorityColor(priority: string); L117 callback (inline callback)(e); L128 callback (inline callback)(e); L142 callback (inline callback)(e); L156 callback (inline callback)(e); L164 callback (inline callback)(); L233 callback (inline callback)(); L240 callback (inline callback)(ticket) |
| `app/agreements/buyer-advisory/page.tsx` | TSX / React · 13,696 bytes · 287 lines | Next.js App Router page and route implementation<br>imports: next, @/components/agreements/agreement-layout, @/components/layout/header<br>exports: metadata, default export<br>functions/methods (1): L18 function BuyerAdvisoryAgreementPage() |
| `app/agreements/channel-partner/page.tsx` | TSX / React · 11,658 bytes · 250 lines | Next.js App Router page and route implementation<br>imports: next, @/components/agreements/agreement-layout, @/components/layout/header<br>exports: metadata, default export<br>functions/methods (1): L20 function ChannelPartnerAgreementPage() |
| `app/agreements/enquiry-form-terms/page.tsx` | TSX / React · 17,022 bytes · 369 lines | Next.js App Router page and route implementation<br>imports: next, @/components/agreements/agreement-layout, @/components/layout/header<br>exports: metadata, default export<br>functions/methods (1): L17 function EnquiryFormTermsPage() |
| `app/agreements/seller-mandate/page.tsx` | TSX / React · 14,610 bytes · 294 lines | Next.js App Router page and route implementation<br>imports: next, @/components/agreements/agreement-layout, @/components/layout/header<br>exports: metadata, default export<br>functions/methods (1): L18 function SellerMandateAgreementPage() |
| `app/api/admin/agents/[id]/credits/route.ts` | TypeScript · 1,580 bytes · 35 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/agent-subscriptions<br>exports: dynamic, revalidate, POST<br>functions/methods (1): L11 async function POST(request: NextRequest, { params }: RouteContext) |
| `app/api/admin/agents/[id]/route.ts` | TypeScript · 2,224 bytes · 55 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/mongodb, @/lib/agent-subscriptions<br>exports: dynamic, revalidate, GET, PATCH<br>functions/methods (2): L17 async function GET(_request: NextRequest, { params }: RouteContext); L33 async function PATCH(request: NextRequest, { params }: RouteContext) |
| `app/api/admin/agents/[id]/subscription/route.ts` | TypeScript · 2,534 bytes · 58 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/agent-subscriptions<br>exports: dynamic, revalidate, POST<br>functions/methods (1): L16 async function POST(request: NextRequest, { params }: RouteContext) |
| `app/api/admin/agents/analytics/route.ts` | TypeScript · 6,607 bytes · 120 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/mongodb, @/lib/agent-subscriptions<br>exports: dynamic, revalidate, GET<br>functions/methods (12): L10 async function GET(request: NextRequest); L67 callback (inline callback)(subscription); L74 callback (inline callback)(sub); L75 callback (inline callback)(sub); L76 callback (inline callback)(code); L78 callback (inline callback)(sub); L80 callback (inline callback)(item); L82 callback (inline callback)(sub); L83 callback (inline callback)(sub); L84 callback (inline callback)(sum, sub); L92 callback (inline callback)(sum, lot); L100 callback (inline callback)(subscription) |
| `app/api/admin/agents/route.ts` | TypeScript · 3,077 bytes · 69 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/mongodb, @/lib/agent-subscriptions<br>exports: dynamic, revalidate, GET<br>functions/methods (3): L10 function escapeRegex(value: string); L14 async function GET(request: NextRequest); L62 callback (inline callback)(user) |
| `app/api/admin/amenities/[id]/route.ts` | TypeScript · 2,426 bytes · 83 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, next/server<br>exports: GET, PUT, DELETE<br>functions/methods (3): L7 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L27 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L61 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/amenities/route.ts` | TypeScript · 1,234 bytes · 38 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server<br>exports: GET, POST<br>functions/methods (2): L5 async function GET(); L17 async function POST(req: NextRequest) |
| `app/api/admin/audit-logs/route.ts` | TypeScript · 4,865 bytes · 127 lines | Next.js App Router API route handler<br>imports: next/server, mongodb, @/lib/api-auth, @/lib/mongodb, @/lib/admin-audit<br>exports: dynamic, GET<br>functions/methods (11): L12 function cleanText(value: string \| null, max = 100); L17 function parseDate(value: string \| null); L24 async function GET(req: NextRequest); L78 callback (inline callback)(row); L90 callback (inline callback)(row); L102 callback (inline callback)(a, b); L108 callback (inline callback)(entry); L108 callback (inline callback)(id); L112 callback (inline callback)(id); L115 callback (inline callback)(actor); L118 callback (inline callback)(entry) |
| `app/api/admin/automatic-reward-tasks/[id]/route.ts` | TypeScript · 3,655 bytes · 58 lines | Next.js App Router API route handler<br>imports: mongodb, @/lib/api-auth, next/server, @/lib/auth, @/lib/mongodb<br>exports: PATCH<br>functions/methods (2): L9 async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }); L31 callback (inline callback)(role: unknown) |
| `app/api/admin/automatic-reward-tasks/route.ts` | TypeScript · 5,476 bytes · 64 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/mongodb, @/lib/automatic-rewards, @/lib/reward-system<br>exports: dynamic, GET, POST<br>functions/methods (10): L12 async function GET(); L21 async callback (inline callback)(task); L26 callback (inline callback)(entry); L29 callback (inline callback)(entry); L32 callback (inline callback)(user); L33 callback (inline callback)(entry); L34 callback (inline callback)(user); L34 callback (inline callback)(entry); L42 async function POST(request: Request); L53 callback (inline callback)(role: unknown) |
| `app/api/admin/blog/auto-link/route.ts` | TypeScript · 1,542 bytes · 44 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/api-auth, @/lib/blog-auto-link<br>exports: POST<br>functions/methods (1): L18 async function POST(request: Request) |
| `app/api/admin/blog/categories/route.ts` | TypeScript · 5,848 bytes · 213 lines | Next.js App Router API route handler<br>imports: mongodb, @/lib/api-auth, @/lib/auth<br>exports: GET, POST, DELETE<br>functions/methods (5): L7 function slugify(text: string); L16 async function GET(); L39 callback (inline callback)(cat); L63 async function POST(request: Request); L152 async function DELETE(request: Request) |
| `app/api/admin/blog/keywords/route.ts` | TypeScript · 3,498 bytes · 116 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth<br>exports: GET, POST<br>functions/methods (6): L5 async function GET(); L18 callback (inline callback)(post); L20 callback (inline callback)(k: string); L21 callback (inline callback)(keyword: string); L28 callback (inline callback)(keyword); L54 async function POST(request: Request) |
| `app/api/admin/blog/posts/[id]/route.ts` | TypeScript · 11,842 bytes · 376 lines | Next.js App Router API route handler<br>imports: mongodb, @/lib/api-auth, @/lib/auth, @/lib/slug, @/lib/blog-auto-link<br>exports: GET, PUT, DELETE<br>functions/methods (6): L9 function slugify(text: string); L19 function extractExcerptFromContent(htmlContent: string, maxLength: number = 200); L44 callback (inline callback)(p); L57 async function GET(request: Request, { params }: { params: Promise<{ id: string }> }); L121 async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }); L310 async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/blog/posts/route.ts` | TypeScript · 7,782 bytes · 241 lines | Next.js App Router API route handler<br>imports: mongodb, @/lib/api-auth, @/lib/auth, @/lib/slug, @/lib/blog-auto-link<br>exports: GET, POST<br>functions/methods (6): L9 function slugify(text: string); L19 function extractExcerptFromContent(htmlContent: string, maxLength: number = 200); L44 callback (inline callback)(p); L57 async function GET(); L79 callback (inline callback)(post); L105 async function POST(request: Request) |
| `app/api/admin/blog/tags/route.ts` | TypeScript · 3,334 bytes · 119 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth<br>exports: GET, POST<br>functions/methods (5): L5 async function GET(); L18 callback (inline callback)(post); L20 callback (inline callback)(tag: string); L31 callback (inline callback)(tag); L57 async function POST(request: Request) |
| `app/api/admin/buyer-messages/[id]/route.ts` | TypeScript · 3,560 bytes · 113 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, next/server, mongodb, @/lib/notifications<br>exports: GET, PATCH<br>functions/methods (2): L10 async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }); L41 async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/buyer-messages/route.ts` | TypeScript · 2,299 bytes · 65 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, next/server<br>exports: GET<br>functions/methods (2): L8 async function GET(request: NextRequest); L47 callback (inline callback)(t) |
| `app/api/admin/categories/[id]/route.ts` | TypeScript · 2,468 bytes · 84 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, next/server<br>exports: GET, PUT, DELETE<br>functions/methods (3): L7 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L27 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L62 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/categories/route.ts` | TypeScript · 1,303 bytes · 39 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server<br>exports: GET, POST<br>functions/methods (2): L5 async function GET(); L17 async function POST(req: NextRequest) |
| `app/api/admin/contacts/route.ts` | TypeScript · 1,319 bytes · 44 lines | Next.js App Router API route handler<br>imports: mongodb, @/lib/api-auth, @/lib/auth<br>exports: GET<br>functions/methods (1): L7 async function GET(request: Request) |
| `app/api/admin/dashboard-stats/route.ts` | TypeScript · 881 bytes · 25 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/mongodb<br>exports: dynamic, GET<br>functions/methods (1): L8 async function GET() |
| `app/api/admin/developers/[id]/route.ts` | TypeScript · 3,066 bytes · 92 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, next/server, mongodb<br>exports: dynamic, revalidate, GET, PUT, DELETE<br>functions/methods (3): L11 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L34 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L73 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/developers/route.ts` | TypeScript · 1,722 bytes · 54 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server<br>exports: dynamic, revalidate, GET, POST<br>functions/methods (2): L9 async function GET(); L26 async function POST(req: NextRequest) |
| `app/api/admin/facilities/[id]/route.ts` | TypeScript · 2,441 bytes · 83 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, next/server<br>exports: GET, PUT, DELETE<br>functions/methods (3): L7 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L27 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L61 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/facilities/route.ts` | TypeScript · 1,245 bytes · 38 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server<br>exports: GET, POST<br>functions/methods (2): L5 async function GET(); L17 async function POST(req: NextRequest) |
| `app/api/admin/head-tags/[id]/route.ts` | TypeScript · 5,128 bytes · 128 lines | Next.js App Router API route handler<br>imports: next/server, mongodb, @/lib/mongodb, @/lib/api-auth, @/lib/head-tag-validation, @/lib/head-tag-activity<br>exports: GET, PUT, DELETE<br>functions/methods (3): L16 async function GET(_request: NextRequest, { params }: RouteContext); L34 async function PUT(request: NextRequest, { params }: RouteContext); L104 async function DELETE(_request: NextRequest, { params }: RouteContext) |
| `app/api/admin/head-tags/route.ts` | TypeScript · 3,418 bytes · 93 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/mongodb, @/lib/api-auth, @/lib/head-tag-validation, @/lib/head-tag-activity<br>exports: GET, POST<br>functions/methods (3): L13 async function GET(); L21 callback (inline callback)(tag); L39 async function POST(request: NextRequest) |
| `app/api/admin/help-articles/route.ts` | TypeScript · 6,591 bytes · 157 lines | Next.js App Router API route handler<br>imports: next/server, zod, @/lib/auth, @/lib/admin-permissions, @/lib/mongodb, @/lib/help-content, @/lib/help-articles<br>exports: dynamic, revalidate, GET, POST, PATCH, DELETE<br>functions/methods (11): L33 callback slugify(value: string); L40 async function requireAdmin(); L46 callback validationResponse(error: z.ZodError); L49 async function GET(); L59 async function POST(request: Request); L62 callback (inline callback)(); L69 callback (inline callback)(article); L100 async function PATCH(request: Request); L103 callback (inline callback)(); L111 callback (inline callback)(article); L142 async function DELETE(request: Request) |
| `app/api/admin/homepage-sections/[id]/properties/route.ts` | TypeScript · 2,323 bytes · 66 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, @/lib/schemas, mongodb<br>exports: POST, DELETE<br>functions/methods (2): L7 async function POST(req: Request, { params }: { params: Promise<{ id: string }> }); L41 async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/homepage-sections/[id]/route.ts` | TypeScript · 3,753 bytes · 114 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, @/lib/schemas<br>exports: GET, PUT, PATCH, DELETE<br>functions/methods (4): L11 async function GET(req: Request, context: Context); L41 async function PUT(req: Request, context: Context); L66 async function PATCH(req: Request, context: Context); L90 async function DELETE(req: Request, context: Context) |
| `app/api/admin/homepage-sections/initialize/route.ts` | TypeScript · 5,349 bytes · 179 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, @/lib/schemas<br>exports: POST<br>functions/methods (4): L121 async function POST(); L148 callback (inline callback)(s); L167 callback (inline callback)(id); L172 callback (inline callback)(id) |
| `app/api/admin/homepage-sections/route.ts` | TypeScript · 1,977 bytes · 57 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, @/lib/schemas<br>exports: GET, POST<br>functions/methods (3): L6 async function GET(); L25 callback (inline callback)(s); L41 async function POST(req: Request) |
| `app/api/admin/import-export/export/route.ts` | TypeScript · 1,914 bytes · 52 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/api-auth, @/lib/mongodb, next/server, @/lib/import-export<br>exports: GET<br>functions/methods (2): L7 async function GET(req: NextRequest); L25 callback (inline callback)({ _id, ...rest }) |
| `app/api/admin/import-export/import/route.ts` | TypeScript · 7,699 bytes · 243 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/api-auth, @/lib/mongodb, next/server, @/lib/import-export<br>exports: POST<br>functions/methods (8): L13 async function findOrCreateConfigEntry(db: any, collection: string, name: string, additionalFields: Record<string, any> = {}); L47 async function processPropertyConfigFields(db: any, record: any); L92 callback (inline callback)(a: string); L111 callback (inline callback)(f: string); L130 async function POST(req: NextRequest); L166 callback (inline callback)(r); L172 callback (inline callback)(r); L172 callback (inline callback)(r) |
| `app/api/admin/import-export/samples/route.ts` | TypeScript · 7,377 bytes · 214 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/api-auth, next/server, xlsx<br>exports: GET<br>functions/methods (3): L157 async function GET(req: NextRequest); L189 callback (inline callback)(record: any); L191 callback (inline callback)(header) |
| `app/api/admin/import-export/validate/route.ts` | TypeScript · 1,402 bytes · 39 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/api-auth, next/server, @/lib/import-export<br>exports: POST<br>functions/methods (1): L6 async function POST(req: NextRequest) |
| `app/api/admin/invoice-settings/route.ts` | TypeScript · 3,610 bytes · 89 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, zod, @/lib/auth, @/lib/mongodb, @/lib/invoices<br>exports: dynamic, revalidate, GET, PUT<br>functions/methods (5): L18 callback optionalText(max: number); L34 callback (inline callback)(value, ctx); L45 async function GET(); L59 async function PUT(request: Request); L72 callback (inline callback)(issue) |
| `app/api/admin/invoices/[id]/pdf/route.ts` | TypeScript · 1,623 bytes · 38 lines | Next.js App Router API route handler<br>imports: mongodb, @/lib/api-auth, next/server, @/lib/auth, @/lib/mongodb, @/lib/invoices<br>exports: dynamic, revalidate, runtime, GET<br>functions/methods (1): L12 async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/invoices/route.ts` | TypeScript · 1,475 bytes · 37 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/mongodb, @/lib/invoices<br>exports: dynamic, revalidate, GET<br>functions/methods (2): L10 callback escapeRegex(value: string); L12 async function GET(request: Request) |
| `app/api/admin/leads/[id]/assign/route.ts` | TypeScript · 4,372 bytes · 153 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/admin-audit, next/server, mongodb<br>exports: POST, DELETE<br>functions/methods (2): L9 async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }); L98 async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/leads/[id]/notes/route.ts` | TypeScript · 2,757 bytes · 82 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, @/lib/admin-permissions, next/server, mongodb<br>exports: POST<br>functions/methods (1): L9 async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/leads/[id]/route.ts` | TypeScript · 5,101 bytes · 182 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, next/server, mongodb<br>exports: GET, PUT, DELETE<br>functions/methods (3): L9 async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }); L93 async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }); L152 async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/leads/bulk-assign/route.ts` | TypeScript · 2,386 bytes · 58 lines | Next.js App Router API route handler<br>imports: next/server, mongodb, @/lib/api-auth, @/lib/mongodb, @/lib/admin-audit, @/lib/admin-bulk<br>exports: dynamic, POST<br>functions/methods (3): L10 async function POST(req: NextRequest); L16 callback (inline callback)(); L32 async callback (inline callback)(id) |
| `app/api/admin/leads/route.ts` | TypeScript · 5,168 bytes · 151 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, next/server, mongodb, @/lib/models<br>exports: GET, POST<br>functions/methods (3): L10 async function GET(request: NextRequest); L65 callback (inline callback)(lead); L98 async function POST(request: NextRequest) |
| `app/api/admin/locations/[id]/route.ts` | TypeScript · 3,590 bytes · 116 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, next/server<br>exports: GET, PUT, DELETE<br>functions/methods (3): L7 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L32 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L90 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/locations/route.ts` | TypeScript · 2,704 bytes · 89 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server<br>exports: GET, POST<br>functions/methods (3): L5 async function GET(req: NextRequest); L29 callback (inline callback)(l); L41 async function POST(req: NextRequest) |
| `app/api/admin/news/[id]/route.ts` | TypeScript · 2,354 bytes · 83 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/api-auth, @/lib/mongodb, mongodb, next/server<br>exports: GET, PUT, DELETE<br>functions/methods (3): L7 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L27 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L61 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/news/route.ts` | TypeScript · 2,053 bytes · 73 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/api-auth, @/lib/mongodb, mongodb<br>exports: GET, POST, PUT<br>functions/methods (3): L6 async function GET(); L22 async function POST(req: Request); L44 async function PUT(req: Request) |
| `app/api/admin/otp/diagnostics/route.ts` | TypeScript · 2,486 bytes · 58 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/mongodb, @/lib/otp-auth, @/lib/otp-auth/providers/airtel, @/lib/otp-auth/providers/twilio, @/lib/otp-auth/providers/two-factor, @/lib/otp-auth/providers/types<br>exports: dynamic, GET<br>functions/methods (6): L13 function describe(provider: OtpProvider); L19 async function GET(); L38 callback (inline callback)(db); L47 callback (inline callback)(rows); L47 callback (inline callback)(row); L48 callback (inline callback)() |
| `app/api/admin/payments/route.ts` | TypeScript · 4,315 bytes · 93 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, mongodb, @/lib/auth, @/lib/mongodb, @/lib/agent-subscriptions<br>exports: dynamic, revalidate, GET<br>functions/methods (5): L14 async function GET(request: NextRequest); L61 callback (inline callback)(payment); L61 callback (inline callback)(id); L65 callback (inline callback)(user); L68 callback (inline callback)(payment) |
| `app/api/admin/properties/[id]/review/route.ts` | TypeScript · 1,793 bytes · 47 lines | Next.js App Router API route handler<br>imports: @/lib/api-auth, next/server, @/lib/agent-subscriptions, @/lib/listing-review-effects<br>exports: dynamic, revalidate, POST<br>functions/methods (2): L14 async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L21 callback (inline callback)() |
| `app/api/admin/properties/[id]/route.ts` | TypeScript · 8,635 bytes · 232 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, next/server, @/lib/agent-subscriptions, @/lib/property-validation, @/lib/notifications<br>exports: dynamic, revalidate, GET, PUT, DELETE<br>functions/methods (3): L14 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L70 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L210 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/properties/[id]/verification/route.ts` | TypeScript · 2,711 bytes · 69 lines | Next.js App Router API route handler<br>imports: next/server, mongodb, @/lib/api-auth, @/lib/mongodb, @/lib/admin-audit, @/lib/land-records, @/lib/site-visits<br>exports: dynamic, POST<br>functions/methods (2): L16 async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L24 callback (inline callback)() |
| `app/api/admin/properties/bulk-review/route.ts` | TypeScript · 2,840 bytes · 62 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/mongodb, @/lib/agent-subscriptions, @/lib/listing-review-effects, @/lib/admin-audit, @/lib/admin-bulk<br>exports: dynamic, POST<br>functions/methods (3): L12 async function POST(req: NextRequest); L18 callback (inline callback)(); L33 async callback (inline callback)(id) |
| `app/api/admin/properties/regenerate-slugs/route.ts` | TypeScript · 1,729 bytes · 57 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, next/server<br>exports: POST<br>functions/methods (1): L6 async function POST(req: NextRequest) |
| `app/api/admin/properties/review/route.ts` | TypeScript · 2,985 bytes · 81 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, next/server<br>exports: dynamic, revalidate, GET<br>functions/methods (2): L12 async function GET(req: NextRequest); L67 callback (inline callback)(p) |
| `app/api/admin/properties/route.ts` | TypeScript · 6,913 bytes · 208 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, next/server, @/lib/property-validation, @/lib/notifications<br>exports: dynamic, revalidate, GET, POST<br>functions/methods (4): L13 async function GET(req: NextRequest); L93 callback (inline callback)(p); L100 callback (inline callback)(p: any); L117 async function POST(req: NextRequest) |
| `app/api/admin/quotes/route.ts` | TypeScript · 1,313 bytes · 44 lines | Next.js App Router API route handler<br>imports: mongodb, @/lib/api-auth, @/lib/auth<br>exports: GET<br>functions/methods (1): L7 async function GET(request: Request) |
| `app/api/admin/rera-requests/[id]/route.ts` | TypeScript · 7,057 bytes · 196 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, @/lib/models, mongodb, @/lib/automatic-rewards, next/server<br>exports: dynamic, revalidate, GET, PATCH<br>functions/methods (6): L19 async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }); L53 async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L73 callback (inline callback)(); L100 callback (inline callback)(d); L101 callback (inline callback)(d, idx); L115 callback (inline callback)(d: ReraRequestedDocument) |
| `app/api/admin/rera-requests/route.ts` | TypeScript · 1,984 bytes · 58 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, @/lib/models, next/server<br>exports: dynamic, revalidate, GET<br>functions/methods (2): L12 async function GET(req: NextRequest); L51 callback (inline callback)(r) |
| `app/api/admin/reviews/[id]/route.ts` | TypeScript · 2,787 bytes · 55 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, next/server<br>exports: PUT, DELETE<br>functions/methods (2): L7 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L33 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/reviews/route.ts` | TypeScript · 682 bytes · 20 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, next/server<br>exports: GET<br>functions/methods (1): L6 async function GET() |
| `app/api/admin/reward-accounts/route.ts` | TypeScript · 2,136 bytes · 42 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/mongodb, @/lib/reward-system<br>exports: dynamic, GET, PATCH<br>functions/methods (2): L9 async function GET(); L29 async function PATCH(request: Request) |
| `app/api/admin/reward-redemptions/bulk/route.ts` | TypeScript · 2,411 bytes · 62 lines | Next.js App Router API route handler<br>imports: next/server, mongodb, @/lib/api-auth, @/lib/mongodb, @/lib/admin-audit, @/lib/admin-bulk, ../route<br>exports: dynamic, POST<br>functions/methods (4): L12 async function POST(req: NextRequest); L18 callback (inline callback)(); L35 async callback (inline callback)(id); L44 callback (inline callback)() |
| `app/api/admin/reward-redemptions/route.ts` | TypeScript · 7,952 bytes · 101 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, mongodb, @/lib/auth, @/lib/mongodb, @/lib/reward-system, @/lib/agent-subscriptions<br>exports: dynamic, GET, PATCH<br>functions/methods (5): L11 async function GET(); L29 async function PATCH(request: Request); L51 async callback (inline callback)(transactionDb, session); L67 async callback (inline callback)(transactionDb, session); L80 async callback (inline callback)(transactionDb, session) |
| `app/api/admin/reward-settings/route.ts` | TypeScript · 2,994 bytes · 42 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, mongodb, @/lib/auth, @/lib/mongodb, @/lib/reward-system<br>exports: dynamic, GET, PUT<br>functions/methods (2): L10 async function GET(); L23 async function PUT(request: Request) |
| `app/api/admin/reward-submissions/route.ts` | TypeScript · 2,182 bytes · 41 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/mongodb, @/lib/reward-system<br>exports: dynamic, GET, PATCH<br>functions/methods (2): L9 async function GET(); L28 async function PATCH(request: Request) |
| `app/api/admin/reward-tasks/[id]/route.ts` | TypeScript · 1,507 bytes · 26 lines | Next.js App Router API route handler<br>imports: mongodb, @/lib/api-auth, next/server, @/lib/auth, @/lib/mongodb<br>exports: PATCH<br>functions/methods (1): L7 async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/reward-tasks/route.ts` | TypeScript · 3,343 bytes · 47 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/api-auth, @/lib/auth, @/lib/mongodb, @/lib/reward-system<br>exports: dynamic, GET, POST<br>functions/methods (4): L9 async function GET(); L23 async function POST(request: Request); L40 callback (inline callback)(id: unknown); L40 callback (inline callback)(id: string) |
| `app/api/admin/seo/pages/[id]/route.ts` | TypeScript · 3,575 bytes · 110 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, next/server<br>exports: GET, PUT, DELETE<br>functions/methods (3): L7 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L35 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L84 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/seo/pages/route.ts` | TypeScript · 2,444 bytes · 75 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, next/server<br>exports: GET, POST<br>functions/methods (3): L6 async function GET(req: NextRequest); L26 callback (inline callback)(p); L38 async function POST(req: NextRequest) |
| `app/api/admin/seo/stats/route.ts` | TypeScript · 2,390 bytes · 65 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/api-auth, @/lib/mongodb<br>exports: GET<br>functions/methods (1): L5 async function GET() |
| `app/api/admin/showcases/route.ts` | TypeScript · 24,143 bytes · 273 lines | Next.js App Router API route handler<br>imports: node:crypto, @/lib/api-auth, mongodb, next/server, @/lib/auth, @/lib/mongodb, @/lib/notifications, @/lib/agent-subscriptions, @/lib/digital-showcases<br>exports: dynamic, revalidate, GET, PATCH<br>functions/methods (14): L14 callback safeRegex(value: string); L15 callback publicListing(listing: Record<string, any> \| null); L23 async function GET(request: Request); L72 callback (inline callback)(row: any); L90 callback normalize(row: any); L98 callback (inline callback)(item); L102 callback (inline callback)(sum: number, count: any); L103 callback (inline callback)(row: any); L104 callback (inline callback)(row: any); L114 async function PATCH(request: Request); L129 async callback (inline callback)(); L134 callback (inline callback)(item: unknown); L137 callback (inline callback)(item: unknown); L270 function parseShowcaseId(value: unknown) |
| `app/api/admin/site-visits/[id]/route.ts` | TypeScript · 2,142 bytes · 45 lines | Next.js App Router API route handler<br>imports: mongodb, next/server, @/lib/api-auth, @/lib/mongodb, @/lib/site-visits<br>exports: dynamic, PATCH<br>functions/methods (2): L12 async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }); L20 callback (inline callback)() |
| `app/api/admin/site-visits/route.ts` | TypeScript · 2,421 bytes · 57 lines | Next.js App Router API route handler<br>imports: mongodb, next/server, @/lib/api-auth, @/lib/mongodb, @/lib/site-visits<br>exports: dynamic, GET<br>functions/methods (8): L11 async function GET(request: NextRequest); L27 callback (inline callback)(visit); L27 callback (inline callback)(id); L28 callback (inline callback)(id); L29 callback (inline callback)(id); L36 callback (inline callback)(user); L40 callback (inline callback)({ _id, history: _history, ...rest }); L49 callback (inline callback)(row) |
| `app/api/admin/states/[id]/route.ts` | TypeScript · 2,381 bytes · 83 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, next/server<br>exports: GET, PUT, DELETE<br>functions/methods (3): L7 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L27 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L61 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/states/route.ts` | TypeScript · 1,229 bytes · 38 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server<br>exports: GET, POST<br>functions/methods (2): L5 async function GET(); L17 async function POST(req: NextRequest) |
| `app/api/admin/subscription-plans/[id]/route.ts` | TypeScript · 3,948 bytes · 90 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/api-auth, @/lib/mongodb, next/server, @/lib/agent-subscriptions<br>exports: dynamic, revalidate, PATCH, DELETE<br>functions/methods (5): L19 function errorResponse(error: unknown); L27 async function PATCH(request: Request, { params }: RouteContext); L36 async callback (inline callback)(db, session); L61 async function DELETE(_request: Request, { params }: RouteContext); L69 async callback (inline callback)(db, session) |
| `app/api/admin/subscription-plans/initialize/route.ts` | TypeScript · 1,513 bytes · 41 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/api-auth, @/lib/mongodb, next/server, @/lib/agent-subscriptions<br>exports: dynamic, revalidate, POST<br>functions/methods (2): L18 async function POST(); L27 async callback (inline callback)(transactionDb, session) |
| `app/api/admin/subscription-plans/route.ts` | TypeScript · 2,602 bytes · 66 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/api-auth, @/lib/mongodb, next/server, @/lib/agent-subscriptions<br>exports: dynamic, revalidate, GET, POST<br>functions/methods (4): L18 function errorResponse(error: unknown); L29 async function GET(); L43 async function POST(request: Request); L50 async callback (inline callback)(db, session) |
| `app/api/admin/tickets/[id]/reply/route.ts` | TypeScript · 1,487 bytes · 48 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, next/server<br>exports: POST<br>functions/methods (1): L7 async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/tickets/[id]/route.ts` | TypeScript · 918 bytes · 26 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, mongodb, next/server<br>exports: GET<br>functions/methods (1): L7 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/admin/tickets/route.ts` | TypeScript · 676 bytes · 20 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, next/server<br>exports: GET<br>functions/methods (1): L6 async function GET() |
| `app/api/admin/users/[id]/role/route.ts` | TypeScript · 3,424 bytes · 78 lines | Next.js App Router API route handler<br>imports: next/server, mongodb, @/lib/api-auth, @/lib/mongodb, @/lib/admin-audit, @/lib/admin-permissions<br>exports: dynamic, GET, PATCH<br>functions/methods (4): L11 async function GET(); L15 callback (inline callback)(role); L20 async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L31 callback (inline callback)() |
| `app/api/admin/users/route.ts` | TypeScript · 5,017 bytes · 170 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/api-auth, @/lib/auth, bcryptjs, next/server, mongodb<br>exports: GET, POST, DELETE<br>functions/methods (4): L11 async function GET(); L35 callback (inline callback)(u); L47 async function POST(request: NextRequest); L129 async function DELETE(request: NextRequest) |
| `app/api/admin/welcome-benefit-settings/route.ts` | TypeScript · 2,647 bytes · 74 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/admin-permissions, @/lib/mongodb<br>exports: dynamic, GET, PUT<br>functions/methods (3): L15 async function requireAdmin(); L20 async function GET(); L33 async function PUT(request: Request) |
| `app/api/agent/leads/[id]/route.ts` | TypeScript · 4,362 bytes · 133 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server, mongodb<br>exports: GET, PUT<br>functions/methods (2): L8 async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }); L67 async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/agent/leads/route.ts` | TypeScript · 4,384 bytes · 119 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server, @/lib/models<br>exports: GET<br>functions/methods (2): L8 async function GET(request: NextRequest); L81 callback (inline callback)(lead) |
| `app/api/agent/profile/route.ts` | TypeScript · 987 bytes · 35 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, mongodb, next/server<br>exports: PUT<br>functions/methods (1): L6 async function PUT(req: NextRequest) |
| `app/api/agent/properties/[id]/route.ts` | TypeScript · 6,327 bytes · 154 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, mongodb, next/server, @/lib/property-validation, @/lib/agent-subscriptions<br>exports: GET, PUT, DELETE<br>functions/methods (3): L8 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L38 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L131 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/agent/properties/route.ts` | TypeScript · 3,864 bytes · 104 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server, @/lib/property-validation, @/lib/notifications<br>exports: GET, POST<br>functions/methods (2): L7 async function GET(req: NextRequest); L35 async function POST(req: NextRequest) |
| `app/api/agent/rera-requests/[id]/route.ts` | TypeScript · 4,385 bytes · 117 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, @/lib/models, mongodb, next/server<br>exports: dynamic, revalidate, GET, PATCH<br>functions/methods (8): L10 async function loadOwnedRequest(id: string, user: any, db: any); L26 async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }); L50 async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L65 callback (inline callback)(); L75 callback (inline callback)(u); L78 callback (inline callback)(d); L88 callback (inline callback)(d); L89 callback (inline callback)(d) |
| `app/api/agent/rera-requests/route.ts` | TypeScript · 5,614 bytes · 140 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, @/lib/models, mongodb, next/server<br>exports: dynamic, revalidate, GET, POST<br>functions/methods (4): L14 async function GET(); L30 callback (inline callback)(r); L39 async function POST(req: NextRequest); L46 callback (inline callback)() |
| `app/api/agent/subscription/checkout/route.ts` | TypeScript · 13,712 bytes · 295 lines | Next.js App Router API route handler<br>imports: node:crypto, next/server, @/lib/auth, @/lib/mongodb, @/lib/agent-subscriptions, @/lib/razorpay, @/lib/rate-limit<br>exports: dynamic, revalidate, runtime, preferredRegion, POST<br>functions/methods (6): L18 function safeErrorDetails(error: unknown, credentials: ReturnType<typeof getRazorpayCredentials>); L38 function safeProviderDescription(value: unknown, credentials: ReturnType<typeof getRazorpayCredentials>); L47 function redactStack(stack: string, credentials: ReturnType<typeof getRazorpayCredentials>); L58 function logCheckout(event: string, details: Record<string, unknown>); L62 function logUnexpectedFailure(stage: string, requestId: string, error: unknown, credentials: ReturnType<typeof getRazorpayCredentials>); L71 async function POST(request: Request) |
| `app/api/agent/subscription/checkout/verify/route.ts` | TypeScript · 3,234 bytes · 61 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/mongodb, @/lib/agent-subscriptions, @/lib/razorpay, @/lib/razorpay-fulfillment, @/lib/rate-limit<br>exports: dynamic, revalidate, runtime, preferredRegion, POST<br>functions/methods (1): L14 async function POST(request: Request) |
| `app/api/agent/subscription/invoices/[id]/pdf/route.ts` | TypeScript · 1,740 bytes · 38 lines | Next.js App Router API route handler<br>imports: mongodb, next/server, @/lib/auth, @/lib/mongodb, @/lib/invoices<br>exports: dynamic, revalidate, runtime, GET<br>functions/methods (1): L11 async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) |
| `app/api/agent/subscription/invoices/route.ts` | TypeScript · 2,205 bytes · 51 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/mongodb, @/lib/agent-subscriptions, @/lib/invoices<br>exports: dynamic, revalidate, runtime, GET<br>functions/methods (4): L11 async function GET(); L29 callback (inline callback)(payment); L31 callback (inline callback)(invoice); L33 callback (inline callback)(payment) |
| `app/api/agent/subscription/plans/route.ts` | TypeScript · 1,189 bytes · 25 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/mongodb, @/lib/agent-subscriptions<br>exports: dynamic, revalidate, GET<br>functions/methods (1): L9 async function GET() |
| `app/api/agent/subscription/route.ts` | TypeScript · 1,002 bytes · 22 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/mongodb, @/lib/agent-subscriptions<br>exports: dynamic, revalidate, GET<br>functions/methods (1): L9 async function GET() |
| `app/api/agent/tickets/[id]/route.ts` | TypeScript · 2,471 bytes · 80 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, mongodb, next/server<br>exports: GET, POST<br>functions/methods (2): L6 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L31 async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/agent/tickets/route.ts` | TypeScript · 2,035 bytes · 63 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server<br>exports: GET, POST<br>functions/methods (2): L6 async function GET(); L27 async function POST(req: NextRequest) |
| `app/api/agents/route.ts` | TypeScript · 1,341 bytes · 40 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, next/server<br>exports: dynamic, GET<br>functions/methods (2): L8 async function GET(); L26 callback (inline callback)(a) |
| `app/api/associate/automatic-rewards/route.ts` | TypeScript · 752 bytes · 19 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/mongodb, @/lib/automatic-rewards<br>exports: dynamic, GET<br>functions/methods (1): L8 async function GET() |
| `app/api/associate/dashboard-stats/route.ts` | TypeScript · 2,613 bytes · 68 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/mongodb, @/lib/reward-system<br>exports: dynamic, GET<br>functions/methods (5): L8 async function GET(); L33 callback (inline callback)(listing); L50 callback countFor(status: string); L50 callback (inline callback)(row); L62 callback (inline callback)(submission) |
| `app/api/associate/leads/[id]/route.ts` | TypeScript · 4,664 bytes · 145 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server, mongodb, @/lib/rate-limit, @/lib/lead-followups<br>exports: GET, PUT<br>functions/methods (2): L10 async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }); L67 async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/associate/leads/route.ts` | TypeScript · 4,566 bytes · 124 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server, @/lib/lead-followups<br>exports: GET<br>functions/methods (3): L15 async function GET(request: NextRequest); L64 callback (inline callback)(lead); L70 callback withBase(extra: Record<string, unknown>) |
| `app/api/associate/profile/route.ts` | TypeScript · 987 bytes · 35 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, mongodb, next/server<br>exports: PUT<br>functions/methods (1): L6 async function PUT(req: NextRequest) |
| `app/api/associate/properties/[id]/route.ts` | TypeScript · 5,713 bytes · 154 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, mongodb, next/server, @/lib/property-validation, @/lib/land-records, @/lib/agent-subscriptions<br>exports: GET, PUT, DELETE<br>functions/methods (3): L9 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L38 async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L129 async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/associate/properties/route.ts` | TypeScript · 3,550 bytes · 100 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server, @/lib/property-validation, @/lib/notifications, @/lib/land-records<br>exports: GET, POST<br>functions/methods (2): L8 async function GET(req: NextRequest); L33 async function POST(req: NextRequest) |
| `app/api/associate/redeem/route.ts` | TypeScript · 4,222 bytes · 46 lines | Next.js App Router API route handler<br>imports: next/server, mongodb, @/lib/auth, @/lib/mongodb, @/lib/reward-system, @/lib/agent-subscriptions<br>exports: dynamic, POST<br>functions/methods (2): L10 async function POST(request: Request); L18 async callback (inline callback)(db, session) |
| `app/api/associate/rera-requests/[id]/route.ts` | TypeScript · 4,085 bytes · 114 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, @/lib/models, mongodb, next/server<br>exports: dynamic, revalidate, GET, PATCH<br>functions/methods (8): L10 async function loadOwnedRequest(id: string, user: any, db: any); L26 async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }); L48 async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L63 callback (inline callback)(); L73 callback (inline callback)(u); L76 callback (inline callback)(d); L85 callback (inline callback)(d); L86 callback (inline callback)(d) |
| `app/api/associate/rera-requests/route.ts` | TypeScript · 5,050 bytes · 134 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, @/lib/models, mongodb, next/server<br>exports: dynamic, revalidate, GET, POST<br>functions/methods (4): L13 async function GET(); L29 callback (inline callback)(r); L37 async function POST(req: NextRequest); L44 callback (inline callback)() |
| `app/api/associate/reviews/route.ts` | TypeScript · 1,516 bytes · 46 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server<br>exports: GET<br>functions/methods (4): L5 async function GET(); L21 callback (inline callback)(p); L35 callback (inline callback)(p); L36 callback (inline callback)(r) |
| `app/api/associate/reward-tasks/route.ts` | TypeScript · 5,389 bytes · 61 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/mongodb, @/lib/reward-system<br>exports: dynamic, GET, POST<br>functions/methods (5): L8 async function GET(); L19 callback (inline callback)(submission); L20 callback (inline callback)(task); L26 async function POST(request: Request); L33 callback (inline callback)(item: unknown) |
| `app/api/associate/rewards/route.ts` | TypeScript · 1,141 bytes · 31 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/mongodb, @/lib/reward-system<br>exports: dynamic, GET<br>functions/methods (2): L8 async function GET(); L23 callback (inline callback)(task) |
| `app/api/associate/showcases/route.ts` | TypeScript · 14,045 bytes · 200 lines | Next.js App Router API route handler<br>imports: node:crypto, mongodb, qrcode, next/server, @/lib/auth, @/lib/mongodb, @/lib/notifications, @/lib/agent-subscriptions, @/lib/digital-showcases<br>exports: dynamic, revalidate, GET, POST, PATCH<br>functions/methods (7): L14 callback isVisibleListing(listing: Record<string, any> \| null, eligibleStatuses: string[]); L22 callback serialize(record: Record<string, any>); L27 callback (inline callback)(event: Record<string, any>); L32 async function GET(); L59 async function POST(request: Request); L80 async callback (inline callback)(); L166 async function PATCH(request: Request) |
| `app/api/associate/site-visits/route.ts` | TypeScript · 1,254 bytes · 33 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/mongodb, @/lib/site-visits<br>exports: dynamic, GET<br>functions/methods (2): L10 async function GET(); L25 callback (inline callback)({ _id, history: _history, ...rest }) |
| `app/api/associate/tickets/[id]/route.ts` | TypeScript · 2,309 bytes · 78 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, mongodb, next/server<br>exports: GET, POST<br>functions/methods (2): L6 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }); L31 async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/associate/tickets/route.ts` | TypeScript · 1,972 bytes · 63 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server<br>exports: GET, POST<br>functions/methods (2): L6 async function GET(); L27 async function POST(req: NextRequest) |
| `app/api/associates/route.ts` | TypeScript · 2,498 bytes · 73 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, next/server<br>exports: dynamic, GET<br>functions/methods (3): L8 async function GET(); L55 callback (inline callback)(s); L57 callback (inline callback)(a) |
| `app/api/auth/apple/route.ts` | TypeScript · 5,534 bytes · 136 lines | Next.js App Router API route handler<br>imports: node:crypto, next/headers, mongodb, @/lib/session-token<br>exports: POST<br>functions/methods (5): L20 async function verifyAppleIdentityToken(token: string); L30 callback (inline callback)(key); L39 callback (inline callback)(value); L46 callback (inline callback)(audience); L53 async function POST(request: Request) |
| `app/api/auth/buyer-quick-register/route.ts` | TypeScript · 4,470 bytes · 144 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, bcryptjs, next/headers, next/server, @/lib/session-token<br>exports: POST<br>functions/methods (1): L19 async function POST(request: Request) |
| `app/api/auth/delete-account/route.ts` | TypeScript · 3,024 bytes · 82 lines | Next.js App Router API route handler<br>imports: next/headers, next/server, mongodb, @/lib/auth<br>exports: dynamic, revalidate, POST<br>functions/methods (2): L18 async function POST(); L65 callback (inline callback)() |
| `app/api/auth/google/route.ts` | TypeScript · 7,749 bytes · 214 lines | Next.js App Router API route handler<br>imports: node:crypto, next/headers, next/server, @/lib/mongodb, @/lib/session-token<br>exports: POST<br>functions/methods (8): L31 constructor(message: string, readonly status = 401); L36 function decodeTokenPart(part: string); L44 async function verifyFirebaseIdToken(token: string); L58 callback (inline callback)(key); L93 function safeUsername(displayName: string, uid: string); L102 async function authenticateIdentity(identity: VerifiedIdentity, sessionUserId?: string); L178 async function POST(request: Request); L180 callback (inline callback)() |
| `app/api/auth/login/route.ts` | TypeScript · 2,759 bytes · 96 lines | Next.js App Router API route handler<br>imports: mongodb, @/lib/rate-limit, bcryptjs, next/headers, @/lib/session-token<br>exports: POST<br>functions/methods (2): L9 async function loginUser(email: string, password: string); L51 async function POST(request: Request) |
| `app/api/auth/logout/route.ts` | TypeScript · 353 bytes · 17 lines | Next.js App Router API route handler<br>imports: next/headers<br>exports: POST<br>functions/methods (1): L3 async function POST() |
| `app/api/auth/me/route.ts` | TypeScript · 1,588 bytes · 55 lines | Next.js App Router API route handler<br>imports: @/lib/auth<br>exports: dynamic, revalidate, GET<br>functions/methods (1): L18 async function GET() |
| `app/api/auth/otp/delivery-report/route.ts` | TypeScript · 1,451 bytes · 37 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/otp-auth/delivery-report, @/lib/otp-auth, @/lib/otp-auth/log<br>exports: dynamic, POST<br>functions/methods (2): L14 async function POST(request: Request); L19 callback (inline callback)() |
| `app/api/auth/otp/login/route.ts` | TypeScript · 2,736 bytes · 78 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/dashboard-path, @/lib/phone, @/lib/otp-auth, @/lib/otp-auth/errors, @/lib/otp-auth/log, @/lib/otp-auth/users<br>exports: POST<br>functions/methods (2): L9 async function POST(request: Request); L12 callback (inline callback)() |
| `app/api/auth/otp/send/route.ts` | TypeScript · 3,811 bytes · 99 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/mongodb, @/lib/phone, @/lib/otp-auth, @/lib/otp-auth/errors, @/lib/otp-auth/providers/msg91, @/lib/otp-auth/users<br>exports: POST<br>functions/methods (3): L17 async function POST(request: Request); L20 callback (inline callback)(); L37 callback (inline callback)(match) |
| `app/api/auth/register/route.ts` | TypeScript · 6,961 bytes · 207 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/rate-limit, bcryptjs, next/server, @/lib/email, @/lib/phone, @/lib/otp-auth, @/lib/otp-auth/users, @/lib/dashboard-path<br>exports: POST<br>functions/methods (2): L17 async function POST(request: Request); L26 callback (inline callback)() |
| `app/api/blog/posts/route.ts` | TypeScript · 10,561 bytes · 347 lines | Next.js App Router API route handler<br>imports: mongodb, @/lib/auth<br>exports: GET, PUT, DELETE<br>functions/methods (6): L6 function slugify(text: string); L16 function extractExcerptFromContent(htmlContent: string, maxLength: number = 200); L41 callback (inline callback)(p); L54 async function GET(request: Request, { params }: { params: Promise<{ id: string }> }); L117 async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }); L282 async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) |
| `app/api/buyer/favorites/[propertyId]/route.ts` | TypeScript · 1,431 bytes · 31 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/favorites, @/lib/rate-limit<br>exports: dynamic, DELETE<br>functions/methods (1): L10 async function DELETE(request: NextRequest, { params }: { params: Promise<{ propertyId: string }> }) |
| `app/api/buyer/favorites/route.ts` | TypeScript · 2,765 bytes · 60 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/favorites, @/lib/rate-limit<br>exports: dynamic, GET, POST<br>functions/methods (3): L10 async function GET(request: NextRequest); L28 async function POST(request: NextRequest); L37 callback (inline callback)() |
| `app/api/buyer/inquiries/route.ts` | TypeScript · 2,200 bytes · 58 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server<br>exports: GET<br>functions/methods (2): L7 async function GET(request: NextRequest); L38 callback (inline callback)(l) |
| `app/api/buyer/messages/[id]/reply/route.ts` | TypeScript · 1,947 bytes · 65 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server, mongodb<br>exports: POST<br>functions/methods (1): L8 async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/buyer/messages/route.ts` | TypeScript · 3,276 bytes · 96 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, next/server, mongodb, @/lib/notifications<br>exports: GET, POST<br>functions/methods (3): L9 async function GET(request: NextRequest); L24 callback (inline callback)(t); L34 async function POST(request: NextRequest) |
| `app/api/buyer/saved-searches/[id]/route.ts` | TypeScript · 3,507 bytes · 75 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/rate-limit, @/lib/saved-searches<br>exports: dynamic, PATCH, DELETE<br>functions/methods (3): L13 async function PATCH(request: NextRequest, { params }: Context); L22 callback (inline callback)(); L58 async function DELETE(request: NextRequest, { params }: Context) |
| `app/api/buyer/saved-searches/route.ts` | TypeScript · 2,517 bytes · 61 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/rate-limit, @/lib/saved-searches<br>exports: dynamic, GET, POST<br>functions/methods (3): L16 async function GET(); L27 async function POST(request: NextRequest); L36 callback (inline callback)() |
| `app/api/buyer/site-visits/route.ts` | TypeScript · 3,422 bytes · 85 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/mongodb, @/lib/rate-limit, @/lib/site-visits<br>exports: dynamic, GET, POST<br>functions/methods (5): L18 function serialize(visit: Record<string, unknown> & { _id: { toString(): string } }); L23 async function GET(); L34 callback (inline callback)(visit); L41 async function POST(request: NextRequest); L50 callback (inline callback)() |
| `app/api/callback/route.ts` | TypeScript · 6,053 bytes · 143 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, next/server, @/lib/email<br>exports: POST<br>functions/methods (2): L8 function callbackAdminTemplate({ name, phone, message }: { name: string; phone: string; message: string }); L90 async function POST(request: Request) |
| `app/api/categories/route.ts` | TypeScript · 470 bytes · 14 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, next/server<br>exports: GET<br>functions/methods (1): L4 async function GET() |
| `app/api/contact/route.ts` | TypeScript · 2,111 bytes · 75 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/rate-limit, next/server, @/lib/email<br>exports: POST<br>functions/methods (1): L12 async function POST(request: Request) |
| `app/api/cron/lead-followups/route.ts` | TypeScript · 1,782 bytes · 48 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/mongodb, @/lib/cron-auth, @/lib/notifications, @/lib/lead-followups<br>exports: dynamic, GET<br>functions/methods (1): L11 async function GET(request: NextRequest) |
| `app/api/cron/subscription-expiry/route.ts` | TypeScript · 1,722 bytes · 42 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/mongodb, @/lib/cron-auth, @/lib/agent-subscriptions, @/lib/notifications<br>exports: dynamic, GET<br>functions/methods (1): L11 async function GET(request: NextRequest) |
| `app/api/developers/[slug]/projects/route.ts` | TypeScript · 4,109 bytes · 133 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, next/server, mongodb<br>exports: GET<br>functions/methods (2): L5 async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }); L111 callback (inline callback)(p) |
| `app/api/developers/[slug]/route.ts` | TypeScript · 3,872 bytes · 121 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, next/server, mongodb<br>exports: GET<br>functions/methods (2): L5 async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }); L93 callback (inline callback)(p) |
| `app/api/developers/route.ts` | TypeScript · 943 bytes · 30 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, next/server<br>exports: GET<br>functions/methods (2): L4 async function GET(); L13 async callback (inline callback)(dev) |
| `app/api/enquiries/route.ts` | TypeScript · 4,365 bytes · 165 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/rate-limit, next/server, @/lib/email<br>exports: POST<br>functions/methods (1): L14 async function POST(req: NextRequest) |
| `app/api/enquiries/verified/route.ts` | TypeScript · 7,656 bytes · 185 lines | Next.js App Router API route handler<br>imports: next/server, mongodb, @/lib/mongodb, @/lib/phone, @/lib/otp-auth, @/lib/digital-showcases, @/lib/notifications, @/lib/email, @/lib/models<br>exports: dynamic, POST<br>functions/methods (4): L18 function fail(error: string, status: number); L22 function text(value: unknown, max: number); L32 async function POST(request: Request); L35 callback (inline callback)() |
| `app/api/head-tags/route.ts` | TypeScript · 824 bytes · 25 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/mongodb, @/lib/head-tag-validation<br>exports: GET<br>functions/methods (3): L6 async function GET(); L13 callback (inline callback)(tag); L14 callback (inline callback)(tag) |
| `app/api/health/route.ts` | TypeScript · 153 bytes · 5 lines | Next.js App Router API route handler<br>exports: dynamic, GET<br>functions/methods (1): L3 function GET() |
| `app/api/homepage-sections-with-properties/route.ts` | TypeScript · 4,424 bytes · 150 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/schemas, mongodb<br>exports: dynamic, revalidate, GET<br>functions/methods (6): L10 function getDominantCategory(properties: any[]); L39 function buildFilterParams(section: any, properties: any[]); L101 async function GET(); L113 async callback (inline callback)(section); L121 callback (inline callback)(id); L136 callback (inline callback)(prop) |
| `app/api/homepage-sections/[id]/properties/route.ts` | TypeScript · 2,002 bytes · 54 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/mongodb, @/lib/auth, mongodb<br>exports: POST, DELETE<br>functions/methods (2): L6 async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }); L31 async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string; propertyId?: string }> }) |
| `app/api/homepage-sections/route.ts` | TypeScript · 1,124 bytes · 36 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/schemas<br>exports: GET, POST<br>functions/methods (2): L4 async function GET(); L21 async function POST(req: Request) |
| `app/api/imagekit-auth/route.ts` | TypeScript · 647 bytes · 21 lines | Next.js App Router API route handler<br>imports: @/lib/imagekit, next/server<br>exports: GET<br>functions/methods (1): L4 async function GET() |
| `app/api/locations/[slug]/route.ts` | TypeScript · 6,607 bytes · 186 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, next/server<br>exports: GET<br>functions/methods (5): L4 async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }); L22 callback (inline callback)(word: string); L54 callback (inline callback)(p: string); L58 callback (inline callback)(phrase: string); L167 callback (inline callback)(p) |
| `app/api/news/[slug]/route.ts` | TypeScript · 667 bytes · 22 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, next/server<br>exports: GET<br>functions/methods (1): L4 async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) |
| `app/api/news/route.ts` | TypeScript · 1,010 bytes · 35 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, next/server<br>exports: GET<br>functions/methods (1): L4 async function GET(req: NextRequest) |
| `app/api/notifications/[id]/route.ts` | TypeScript · 1,866 bytes · 45 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/mongodb, @/lib/notifications, next/server<br>exports: dynamic, revalidate, PATCH<br>functions/methods (1): L12 async function PATCH(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/notifications/route.ts` | TypeScript · 3,055 bytes · 73 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/mongodb, @/lib/notifications, @/lib/safe-internal-href, next/server<br>exports: dynamic, revalidate, GET, PATCH<br>functions/methods (4): L13 async function GET(request: NextRequest); L32 callback (inline callback)(item); L51 async function PATCH(request: NextRequest); L56 callback (inline callback)() |
| `app/api/otp/send/route.ts` | TypeScript · 945 bytes · 31 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/otp<br>exports: POST<br>functions/methods (1): L4 async function POST(req: NextRequest) |
| `app/api/otp/verify/route.ts` | TypeScript · 813 bytes · 30 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/otp<br>exports: POST<br>functions/methods (1): L4 async function POST(req: NextRequest) |
| `app/api/properties/[id]/reviews/route.ts` | TypeScript · 4,224 bytes · 61 lines | Next.js App Router API route handler<br>imports: @/lib/auth, @/lib/mongodb, mongodb, next/server<br>exports: dynamic, GET, POST<br>functions/methods (3): L8 async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }); L29 callback (inline callback)(sum, review); L35 async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/properties/[id]/route.ts` | TypeScript · 1,591 bytes · 48 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/land-records, mongodb, next/server<br>exports: GET<br>functions/methods (1): L6 async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) |
| `app/api/properties/compare/route.ts` | TypeScript · 2,259 bytes · 71 lines | Next.js App Router API route handler<br>imports: mongodb, next/server, @/lib/mongodb, @/lib/property-compare, @/lib/rate-limit<br>exports: dynamic, GET<br>functions/methods (4): L43 async function GET(request: NextRequest); L54 callback (inline callback)(id); L57 callback (inline callback)(doc); L58 callback (inline callback)(id) |
| `app/api/properties/route.ts` | TypeScript · 11,761 bytes · 371 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/land-records, next/server, mongodb<br>exports: dynamic, revalidate, GET<br>functions/methods (6): L10 async function GET(req: NextRequest); L91 callback (inline callback)(pt); L99 callback (inline callback)(pc); L107 callback (inline callback)(ts); L115 callback (inline callback)(pt); L353 callback (inline callback)(p) |
| `app/api/properties/type-lookup/[slug]/route.ts` | TypeScript · 1,509 bytes · 47 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/mongodb<br>exports: GET<br>functions/methods (3): L11 function getPropertyTypeSlug(propertyType: string); L16 callback (inline callback)(t); L23 async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) |
| `app/api/property-enquiry/route.ts` | TypeScript · 9,851 bytes · 312 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/rate-limit, next/server, mongodb, bcryptjs, next/headers, @/lib/email, @/lib/models, @/lib/otp, @/lib/session-token, @/lib/notifications<br>exports: POST<br>functions/methods (2): L23 async function autoRegisterBuyer(name: string, phone: string, req: NextRequest); L101 async function POST(req: NextRequest) |
| `app/api/quote/route.ts` | TypeScript · 2,402 bytes · 91 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/rate-limit, next/server, @/lib/email<br>exports: POST<br>functions/methods (1): L12 async function POST(request: Request) |
| `app/api/reports/route.ts` | TypeScript · 1,549 bytes · 41 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/mongodb, @/lib/auth<br>exports: POST<br>functions/methods (2): L8 async function POST(request: Request); L10 callback (inline callback)() |
| `app/api/reviews/[id]/actions/route.ts` | TypeScript · 2,700 bytes · 46 lines | Next.js App Router API route handler<br>imports: mongodb, next/server, @/lib/auth, @/lib/mongodb<br>exports: POST<br>functions/methods (1): L6 async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) |
| `app/api/search/voice/route.ts` | TypeScript · 29,988 bytes · 880 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/rate-limit, next/server<br>exports: dynamic, revalidate, GET, POST<br>functions/methods (43): L154 function normalizeText(text: string); L162 function tokenize(text: string); L167 function fuzzyMatch(query: string, target: string, threshold = 0.6); L185 function levenshteinDistance(a: string, b: string); L186 callback (inline callback)(); L206 function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number); L217 function toRad(deg: number); L250 async function parseVoiceQuery(query: string, db: any); L329 callback (inline callback)(alias); L410 callback (inline callback)(kw); L417 callback (inline callback)(kw); L424 callback (inline callback)(kw); L431 callback (inline callback)(kw); L438 callback (inline callback)(kw); L445 callback (inline callback)(kw); L472 callback (inline callback)(t); L483 callback (inline callback)(t); L496 callback (inline callback)(d); L505 callback (inline callback)(t); L515 function buildMongoQuery(parsed: ParsedQuery); L526 callback (inline callback)(loc); L538 callback (inline callback)(c); L543 callback (inline callback)(sector); L549 callback (inline callback)(c); L554 callback (inline callback)(type); L560 callback (inline callback)(c); L590 callback (inline callback)(s); L595 callback (inline callback)(c); L602 callback (inline callback)(s); L609 callback (inline callback)(d); L615 callback (inline callback)(amenity); L622 callback (inline callback)(c); L628 callback (inline callback)(type); L636 callback (inline callback)(landmark); L643 callback (inline callback)(c); L685 function filterByDistance(properties: any[], userLocation: UserLocation, maxDistanceKm: number); L693 callback (inline callback)(property); L709 callback (inline callback)(property); L710 callback (inline callback)(a, b); L714 function formatDistance(km: number); L725 async function GET(req: NextRequest); L796 callback (inline callback)(p); L848 async function POST(req: NextRequest) |
| `app/api/sell-enquiry/route.ts` | TypeScript · 3,501 bytes · 121 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/rate-limit, next/server, @/lib/email<br>exports: POST<br>functions/methods (1): L12 async function POST(request: Request) |
| `app/api/send-eoi/route.ts` | TypeScript · 2,513 bytes · 65 lines | Next.js App Router API route handler<br>imports: next/server, nodemailer<br>exports: POST<br>functions/methods (1): L5 async function POST(request: Request) |
| `app/api/showcase/[slug]/brochure/route.ts` | TypeScript · 12,772 bytes · 240 lines | Next.js App Router API route handler<br>imports: node:fs, node:path, pdfkit, qrcode, next/server, @/lib/mongodb, @/lib/digital-showcases<br>exports: runtime, dynamic, revalidate, GET<br>functions/methods (18): L27 function loadFont(file: string); L36 async function fetchSafeImage(value: unknown); L54 callback humanize(value: unknown); L55 callback rupees(value: unknown); L57 async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }); L76 callback (inline callback)(item); L79 callback (inline callback)(item, index, all); L81 callback (inline callback)(item); L92 callback (inline callback)(chunk); L93 callback (inline callback)(resolve, reject); L94 callback (inline callback)(); L99 callback drawImage(image: Buffer, x: number, y: number, width: number, height: number); L109 callback sectionTitle(text: string); L115 callback footer(); L123 callback newPage(); L128 function ensureSpace(height: number); L152 callback (inline callback)([label, value], index); L211 callback (inline callback)(image, index) |
| `app/api/showcase/[slug]/qr/route.ts` | TypeScript · 942 bytes · 16 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/mongodb, @/lib/digital-showcases<br>exports: dynamic, revalidate, GET<br>functions/methods (1): L8 async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) |
| `app/api/site-visits/[id]/route.ts` | TypeScript · 2,992 bytes · 72 lines | Next.js App Router API route handler<br>imports: mongodb, next/server, @/lib/auth, @/lib/mongodb, @/lib/rate-limit, @/lib/site-visits<br>exports: dynamic, PATCH<br>functions/methods (2): L19 async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }); L31 callback (inline callback)() |
| `app/api/site-visits/slots/route.ts` | TypeScript · 1,311 bytes · 30 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/mongodb, @/lib/rate-limit, @/lib/site-visits<br>exports: dynamic, GET<br>functions/methods (1): L11 async function GET(request: NextRequest) |
| `app/api/states/route.ts` | TypeScript · 450 bytes · 14 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, next/server<br>exports: GET<br>functions/methods (1): L4 async function GET() |
| `app/api/subscription/plans/route.ts` | TypeScript · 1,932 bytes · 38 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/mongodb, @/lib/agent-subscriptions, @/lib/subscription-plan-catalog<br>exports: dynamic, revalidate, GET<br>functions/methods (3): L11 async function GET(); L20 callback (inline callback)(plan); L23 callback (inline callback)(plan) |
| `app/api/upload/route.ts` | TypeScript · 1,469 bytes · 49 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/imagekit<br>exports: POST<br>functions/methods (1): L4 async function POST(req: NextRequest) |
| `app/api/user/notification-preferences/route.ts` | TypeScript · 1,381 bytes · 37 lines | Next.js App Router API route handler<br>imports: next/server, mongodb, @/lib/auth, @/lib/mongodb<br>exports: dynamic, GET, PUT<br>functions/methods (3): L8 async function GET(); L20 async function PUT(request: NextRequest); L24 callback (inline callback)() |
| `app/api/user/phone/route.ts` | TypeScript · 2,360 bytes · 69 lines | Next.js App Router API route handler<br>imports: next/server, @/lib/auth, @/lib/mongodb, @/lib/phone, @/lib/otp-auth, @/lib/otp-auth/errors, @/lib/otp-auth/users<br>exports: POST<br>functions/methods (3): L13 async function POST(request: Request); L19 callback (inline callback)(); L37 callback (inline callback)(match) |
| `app/api/user/profile/route.ts` | TypeScript · 3,643 bytes · 84 lines | Next.js App Router API route handler<br>imports: @/lib/mongodb, @/lib/auth, mongodb, @/lib/automatic-rewards, @/lib/agent-subscriptions, next/server<br>exports: PUT<br>functions/methods (3): L12 async function PUT(req: NextRequest); L68 callback (inline callback)(entry); L68 callback (inline callback)(credit) |
| `app/api/webhooks/razorpay/route.ts` | TypeScript · 4,243 bytes · 94 lines | Next.js App Router API route handler<br>imports: node:crypto, next/server, @/lib/mongodb, @/lib/agent-subscriptions, @/lib/razorpay-fulfillment, @/lib/razorpay<br>exports: dynamic, revalidate, runtime, preferredRegion, POST<br>functions/methods (1): L13 async function POST(request: Request) |
| `app/api/well-known/apple-app-site-association/route.ts` | TypeScript · 972 bytes · 33 lines | Next.js App Router API route handler<br>exports: dynamic, GET<br>functions/methods (1): L7 function GET() |
| `app/api/well-known/assetlinks/route.ts` | TypeScript · 1,010 bytes · 31 lines | Next.js App Router API route handler<br>exports: dynamic, GET<br>functions/methods (2): L7 function GET(); L11 callback (inline callback)(f) |
| `app/area-converter/layout.tsx` | TSX / React · 341 bytes · 5 lines | Next.js App Router layout and route metadata<br>imports: @/components/seo/breadcrumb-json-ld<br>exports: default export<br>functions/methods (1): L3 function AreaConverterLayout({ children }: { children: React.ReactNode }) |
| `app/area-converter/page.tsx` | TSX / React · 10,541 bytes · 263 lines | Next.js App Router page and route implementation<br>imports: react, @/components/layout/header, @/components/layout/footer, lucide-react<br>exports: default export<br>functions/methods (14): L47 function AreaConverterPage(); L54 callback handleConvert(); L69 callback handleSwap(); L76 callback handleCopy(index: number); L81 callback (inline callback)(); L84 callback handleClear(); L110 callback (inline callback)(e); L116 callback (inline callback)(unit); L129 callback (inline callback)(e); L154 callback (inline callback)(e); L160 callback (inline callback)(unit); L196 callback (inline callback)(row, idx); L204 callback (inline callback)(); L212 callback (inline callback)(conv, cidx) |
| `app/associate/dashboard/loading.tsx` | TSX / React · 2,414 bytes · 60 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (4): L1 function AssociateDashboardLoading(); L13 callback (inline callback)(i); L27 callback (inline callback)(i); L44 callback (inline callback)(i) |
| `app/associate/dashboard/page.tsx` | TSX / React · 5,706 bytes · 121 lines | Next.js App Router page and route implementation<br>imports: react, next/link, @/components/associate/agent-subscription-summary-card<br>exports: default export<br>functions/methods (3): L7 function AssociateDashboardPage(); L23 callback (inline callback)(); L24 async callback loadData() |
| `app/associate/layout.tsx` | TSX / React · 1,012 bytes · 36 lines | Next.js App Router layout and route metadata<br>imports: react, next, next/navigation, @/lib/auth, @/components/dashboard/dashboard-layout-wrapper<br>exports: dynamic, revalidate, metadata, default export<br>functions/methods (1): L16 async function AssociateLayout({ children }: { children: React.ReactNode }) |
| `app/associate/leads/page.tsx` | TSX / React · 997 bytes · 32 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, @/lib/auth, @/components/associate/leads-list<br>exports: metadata, default export<br>functions/methods (1): L11 async function AssociateLeadsPage() |
| `app/associate/login/page.tsx` | TSX / React · 1,830 bytes · 48 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, @/components/forms/associate-login-form, next/link<br>exports: metadata, default export<br>functions/methods (1): L12 function AssociateLoginPage() |
| `app/associate/profile/page.tsx` | TSX / React · 8,422 bytes · 217 lines | Next.js App Router page and route implementation<br>imports: react, @/components/ui/button, @/components/ui/input, lucide-react, @/components/account/profile-image-upload, @/components/account/delete-account-section, @/components/account/profile-phone-field, @/lib/notify, @/components/associate/welcome-benefit-dialog<br>exports: default export<br>functions/methods (12): L16 function AssociateProfilePage(); L27 callback (inline callback)(); L28 async callback loadUser(); L48 async callback handleSubmit(e: React.FormEvent); L64 callback (inline callback)(reward: { task_title?: string; points?: number }); L65 callback (inline callback)(sum: number, reward: { points?: number }); L66 callback (inline callback)(prev: any); L150 callback (inline callback)(e); L164 callback (inline callback)(phone); L166 callback (inline callback)(prev: any); L211 callback (inline callback)(open); L211 callback (inline callback)(current) |
| `app/associate/properties/[id]/edit/page.tsx` | TSX / React · 1,802 bytes · 60 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, @/components/forms/property-form-wrapper, @/components/forms/property-form-multistep<br>exports: default export<br>functions/methods (3): L8 function EditPropertyPage({ params }: { params: Promise<{ id: string }> }); L14 callback (inline callback)(); L15 async callback loadProperty() |
| `app/associate/properties/new/page.tsx` | TSX / React · 475 bytes · 15 lines | Next.js App Router page and route implementation<br>imports: @/components/forms/property-form-wrapper, @/components/forms/property-form-multistep<br>exports: default export<br>functions/methods (1): L6 function AssociateAddPropertyPage() |
| `app/associate/properties/page.tsx` | TSX / React · 10,339 bytes · 250 lines | Next.js App Router page and route implementation<br>imports: next/link, @/components/ui/button, lucide-react, react, @/components/associate/digital-showcases-panel, @/lib/utils, @/components/help/help-link<br>exports: default export<br>functions/methods (14): L23 function getReviewStatus(p: any); L36 function AssociatePropertiesPage(); L41 callback (inline callback)(); L47 callback (inline callback)(); L48 async callback loadProperties(); L63 async callback handleDelete(id: string); L68 callback (inline callback)(p); L78 callback (inline callback)(p); L79 callback (inline callback)(p); L80 callback (inline callback)(p); L102 callback (inline callback)(); L127 callback (inline callback)(s); L165 callback (inline callback)(property); L214 callback (inline callback)() |
| `app/associate/register/page.tsx` | TSX / React · 1,568 bytes · 42 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, @/components/forms/associate-register-form, next/link<br>exports: metadata, default export<br>functions/methods (1): L12 function AssociateRegisterPage() |
| `app/associate/rera/[id]/page.tsx` | TSX / React · 11,017 bytes · 302 lines | Next.js App Router page and route implementation<br>imports: next/link, react, @/components/ui/button, lucide-react, @/components/rera/rera-status-badge, @/components/forms/document-upload-field, @/lib/models<br>exports: default export<br>functions/methods (14): L25 function formatDate(d: string \| Date \| undefined); L36 function AssociateReraDetailPage({ params }: { params: Promise<{ id: string }> }); L45 async callback load(); L66 callback (inline callback)(); L71 async callback submitDocuments(); L77 callback (inline callback)(d); L78 callback (inline callback)(d); L122 callback (inline callback)(d); L123 callback (inline callback)(d); L199 callback (inline callback)(d); L205 callback (inline callback)(file); L206 callback (inline callback)(prev); L265 callback (inline callback)(ev, idx); L294 function Detail({ label, value }: { label: string; value?: string }) |
| `app/associate/rera/new/page.tsx` | TSX / React · 11,136 bytes · 321 lines | Next.js App Router page and route implementation<br>imports: next/link, react, next/navigation, @/components/ui/button, lucide-react, @/lib/models<br>exports: default export<br>functions/methods (20): L23 function NewAssociateReraRequestPage(); L43 callback (inline callback)(); L44 async callback load(); L61 callback set(key: keyof typeof form, value: string); L62 callback (inline callback)(prev); L64 callback onSelectListing(id: string); L66 callback (inline callback)(x); L73 async callback handleSubmit(e: React.FormEvent); L150 callback (inline callback)(e); L155 callback (inline callback)(l); L177 callback (inline callback)(e); L189 callback (inline callback)(e); L193 callback (inline callback)(t); L207 callback (inline callback)(e); L220 callback (inline callback)(e); L233 callback (inline callback)(e); L246 callback (inline callback)(e); L265 callback (inline callback)(e); L277 callback (inline callback)(e); L289 callback (inline callback)(e) |
| `app/associate/rera/page.tsx` | TSX / React · 5,085 bytes · 129 lines | Next.js App Router page and route implementation<br>imports: next/link, react, @/components/ui/button, lucide-react, @/components/rera/rera-status-badge, @/lib/models<br>exports: default export<br>functions/methods (5): L10 function AssociateReraPage(); L14 callback (inline callback)(); L15 async callback load(); L32 callback (inline callback)(r); L92 callback (inline callback)(r) |
| `app/associate/reviews/page.tsx` | TSX / React · 5,135 bytes · 126 lines | Next.js App Router page and route implementation<br>imports: lucide-react, react<br>exports: default export<br>functions/methods (8): L6 function AssociateReviewsPage(); L10 callback (inline callback)(); L11 async callback loadReviews(); L26 callback (inline callback)(sum, r); L48 callback (inline callback)(_, i); L78 callback (inline callback)(r); L97 callback (inline callback)(review); L101 callback (inline callback)(_, i) |
| `app/associate/rewards/page.tsx` | TSX / React · 13,999 bytes · 85 lines | Next.js App Router page and route implementation<br>imports: react, swr, lucide-react, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/input, @/components/ui/label, @/components/ui/textarea<br>exports: default export<br>functions/methods (17): L18 function AssociateRewardsPage(); L19 async callback (inline callback)(url: string); L24 async callback (inline callback)(url: string); L35 async function submitTask(event: React.FormEvent<HTMLFormElement>); L50 async function requestRedemption(); L61 callback (inline callback)(submission); L61 callback (inline callback)(stat); L64 callback (inline callback)(task); L79 callback (inline callback)(task); L79 callback (inline callback)(); L80 callback (inline callback)(event); L80 callback (inline callback)(event); L80 callback (inline callback)(); L81 callback (inline callback)(submission); L81 callback (inline callback)(entry); L82 callback (inline callback)(e); L82 callback (inline callback)() |
| `app/associate/site-visits/page.tsx` | TSX / React · 526 bytes · 17 lines | Next.js App Router page and route implementation<br>imports: @/components/site-visits/visits-list<br>exports: metadata, default export<br>functions/methods (1): L5 function AssociateSiteVisitsPage() |
| `app/associate/subscription/page.tsx` | TSX / React · 367 bytes · 11 lines | Next.js App Router page and route implementation<br>imports: next, @/components/associate/agent-subscription-page<br>exports: metadata, default export<br>functions/methods (1): L9 function AssociateSubscriptionPage() |
| `app/associate/tickets/[id]/page.tsx` | TSX / React · 11,194 bytes · 292 lines | Next.js App Router page and route implementation<br>imports: next/link, react, next/navigation, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (11): L31 function AssociateTicketDetailPage(); L39 callback (inline callback)(); L43 async callback loadTicket(); L55 async callback handleSubmitReply(e: React.FormEvent); L77 callback getPriorityColor(priority: string); L87 callback getStatusColor(status: string); L97 callback getStatusIcon(status: string); L112 callback getAllReplies(); L115 callback (inline callback)(a, b); L209 callback (inline callback)(reply); L265 callback (inline callback)(e) |
| `app/associate/tickets/page.tsx` | TSX / React · 11,713 bytes · 276 lines | Next.js App Router page and route implementation<br>imports: next/link, react, @/components/ui/button, lucide-react, @/components/ui/dialog<br>exports: default export<br>functions/methods (16): L15 function AssociateTicketsPage(); L27 callback (inline callback)(); L31 async callback loadTickets(); L43 async callback handleSubmit(e: React.FormEvent); L64 callback (inline callback)(t); L65 callback (inline callback)(t); L66 callback (inline callback)(t); L68 callback getStatusIcon(status: string); L82 callback getPriorityColor(priority: string); L117 callback (inline callback)(e); L128 callback (inline callback)(e); L142 callback (inline callback)(e); L156 callback (inline callback)(e); L164 callback (inline callback)(); L233 callback (inline callback)(); L240 callback (inline callback)(ticket) |
| `app/auth/login/loading.tsx` | TSX / React · 1,746 bytes · 52 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (1): L1 function LoginLoading() |
| `app/auth/login/page.tsx` | TSX / React · 2,159 bytes · 54 lines | Next.js App Router page and route implementation<br>imports: next, @/components/forms/login-form, @/components/auth/list-land-promo, next/link, next/navigation, @/lib/auth, @/lib/dashboard-path<br>exports: metadata, dynamic, default export<br>functions/methods (1): L16 async function LoginPage() |
| `app/auth/register/loading.tsx` | TSX / React · 2,092 bytes · 62 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (1): L1 function RegisterLoading() |
| `app/auth/register/page.tsx` | TSX / React · 1,488 bytes · 42 lines | Next.js App Router page and route implementation<br>imports: next, @/components/forms/register-form, next/link, next/navigation, @/lib/auth, @/lib/dashboard-path<br>exports: metadata, dynamic, default export<br>functions/methods (1): L15 async function RegisterPage() |
| `app/bigha-to-acre/page.tsx` | TSX / React · 750 bytes · 18 lines | Next.js App Router page and route implementation<br>imports: next, @/components/tools/bigha-acre-converter, @/components/tools/bigha-acre-guide<br>exports: metadata, default export<br>functions/methods (1): L11 function BighaToAcrePage() |
| `app/blog/[slug]/_blog-detail-components.tsx` | TSX / React · 7,112 bytes · 223 lines | Route-local helper module (components, server actions, or queries)<br>imports: react, next/link, @/lib/utils, lucide-react<br>exports: TableOfContents, ShareButtons, ReadingProgressBar, BackToTop<br>functions/methods (23): L30 function extractHeadings(html: string); L35 callback (inline callback)(h, idx); L43 function TableOfContents({ content }: { content: string }); L47 callback (inline callback)(); L55 callback (inline callback)(h, idx); L63 callback (inline callback)(); L66 callback (inline callback)(entries); L77 callback (inline callback)({ id }); L81 callback (inline callback)(); L93 callback (inline callback)(h); L97 callback (inline callback)(e); L124 function ShareButtons({ title, url }: { title: string; url: string }); L127 callback handleCopy(); L130 callback (inline callback)(); L174 function ReadingProgressBar(); L177 callback (inline callback)(); L178 callback handleScroll(); L186 callback (inline callback)(); L202 function BackToTop(); L205 callback (inline callback)(); L206 callback handleScroll(); L208 callback (inline callback)(); L216 callback (inline callback)() |
| `app/blog/[slug]/loading.tsx` | TSX / React · 1,307 bytes · 31 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (1): L1 function Loading() |
| `app/blog/[slug]/page.tsx` | TSX / React · 21,911 bytes · 529 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, mongodb, next/link, next/script, lucide-react, @/components/layout/header, @/components/layout/footer, @/lib/schema-markup-generator, ./_blog-detail-components<br>exports: generateMetadata, default export<br>functions/methods (11): L54 async function getBlogPost(slug: string); L79 async function getRelatedPosts(category: string, currentSlug: string); L107 callback (inline callback)(p); L117 async function generateMetadata({ params }: { params: Promise<{ slug: string }> }); L153 async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }); L180 callback (inline callback)(schema, index); L288 callback (inline callback)(tag: string); L316 callback (inline callback)(faq: any); L316 callback (inline callback)(faq: any, index: number); L421 callback (inline callback)(tag: string); L454 callback (inline callback)(related) |
| `app/blog/_actions.ts` | TypeScript · 2,283 bytes · 91 lines | Route-local helper module (components, server actions, or queries)<br>imports: mongodb<br>exports: getBlogPostBySlug, getBlogPostById<br>functions/methods (2): L5 async function getBlogPostBySlug(slug: string, includeUnpublished: boolean = false); L44 async function getBlogPostById(id: string) |
| `app/blog/_components.tsx` | TSX / React · 2,285 bytes · 75 lines | Route-local helper module (components, server actions, or queries)<br>imports: next/link, next/image, @/components/ui/button<br>exports: BlogPostPreview<br>functions/methods (2): L24 function BlogPostPreview({ blogPost }: BlogPostPreviewProps); L58 callback (inline callback)(tag) |
| `app/blog/layout.tsx` | TSX / React · 145 bytes · 5 lines | Next.js App Router layout and route metadata<br>imports: @/styles/blog-content.css<br>exports: default export<br>functions/methods (1): L3 function BlogLayout({ children }: { children: React.ReactNode }) |
| `app/blog/loading.tsx` | TSX / React · 857 bytes · 21 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L7 callback (inline callback)(i) |
| `app/blog/page.tsx` | TSX / React · 1,345 bytes · 41 lines | Next.js App Router page and route implementation<br>imports: next, @/components/blog/blog-grid, @/components/layout/header, @/components/layout/footer<br>exports: metadata, default export<br>functions/methods (1): L17 function BlogPage() |
| `app/blog/preview/[slug]/page.tsx` | TSX / React · 1,567 bytes · 48 lines | Next.js App Router page and route implementation<br>imports: next/navigation, @/app/blog/_actions, @/app/blog/_components, @/lib/auth, @/components/layout/header, @/components/layout/footer<br>exports: default export<br>functions/methods (1): L10 async function BlogPostPreviewPage({ params }: { params: Promise<{ slug: string }> }) |
| `app/blogs/[slug]/_blog-detail-components.tsx` | TSX / React · 7,142 bytes · 223 lines | Route-local helper module (components, server actions, or queries)<br>imports: react, next/link, @/lib/utils, lucide-react<br>exports: TableOfContents, ShareButtons, ReadingProgressBar, BackToTop<br>functions/methods (23): L30 function extractHeadings(html: string); L35 callback (inline callback)(h, idx); L43 function TableOfContents({ content }: { content: string }); L47 callback (inline callback)(); L55 callback (inline callback)(h, idx); L63 callback (inline callback)(); L66 callback (inline callback)(entries); L77 callback (inline callback)({ id }); L81 callback (inline callback)(); L93 callback (inline callback)(h); L97 callback (inline callback)(e); L124 function ShareButtons({ title, url }: { title: string; url: string }); L127 callback handleCopy(); L130 callback (inline callback)(); L174 function ReadingProgressBar(); L177 callback (inline callback)(); L178 callback handleScroll(); L186 callback (inline callback)(); L202 function BackToTop(); L205 callback (inline callback)(); L206 callback handleScroll(); L208 callback (inline callback)(); L216 callback (inline callback)() |
| `app/blogs/[slug]/loading.tsx` | TSX / React · 1,307 bytes · 31 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (1): L1 function Loading() |
| `app/blogs/[slug]/page.tsx` | TSX / React · 20,411 bytes · 506 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, mongodb, next/link, next/script, lucide-react, @/components/layout/header, @/components/layout/footer, @/lib/schema-markup-generator, ./_blog-detail-components<br>exports: generateMetadata, default export<br>functions/methods (10): L54 async function getBlogPost(slug: string); L79 async function getRelatedPosts(category: string, currentSlug: string); L107 callback (inline callback)(p); L117 async function generateMetadata({ params }: { params: Promise<{ slug: string }> }); L153 async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }); L180 callback (inline callback)(schema, index); L287 callback (inline callback)(tag: string); L315 callback (inline callback)(faq: FAQItem); L315 callback (inline callback)(faq: FAQItem, index: number); L433 callback (inline callback)(related) |
| `app/blogs/_actions.ts` | TypeScript · 2,713 bytes · 77 lines | Route-local helper module (components, server actions, or queries)<br>imports: @/lib/mongodb, mongodb<br>exports: getBlogPostById, getBlogPostBySlug<br>functions/methods (2): L6 async function getBlogPostById(id: string); L41 async function getBlogPostBySlug(slug: string) |
| `app/blogs/layout.tsx` | TSX / React · 315 bytes · 5 lines | Next.js App Router layout and route metadata<br>imports: @/components/seo/breadcrumb-json-ld<br>exports: default export<br>functions/methods (1): L3 function BlogsLayout({ children }: { children: React.ReactNode }) |
| `app/blogs/loading.tsx` | TSX / React · 857 bytes · 21 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L7 callback (inline callback)(i) |
| `app/blogs/page.tsx` | TSX / React · 17,618 bytes · 380 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, next/link, next/image, lucide-react, @/lib/mongodb<br>exports: metadata, default export<br>functions/methods (9): L38 async function getBlogPosts(); L47 callback (inline callback)(post); L66 async function getCategories(); L76 async function BlogsPage({ searchParams, }: { searchParams: Promise<{ category?: string; search?: string }> }); L89 callback (inline callback)(post); L95 callback (inline callback)(post); L126 callback (inline callback)(category); L258 callback (inline callback)(post); L316 callback (inline callback)(post) |
| `app/builder/analytics/page.tsx` | TSX / React · 886 bytes · 24 lines | Next.js App Router page and route implementation<br>exports: default export<br>functions/methods (1): L3 function AnalyticsPage() |
| `app/builder/layout.tsx` | TSX / React · 927 bytes · 32 lines | Next.js App Router layout and route metadata<br>imports: react, next, next/navigation, @/lib/auth, @/components/dashboard/dashboard-layout-wrapper<br>exports: dynamic, revalidate, metadata, default export<br>functions/methods (1): L16 async function BuilderLayout({ children }: { children: React.ReactNode }) |
| `app/builder/leads/page.tsx` | TSX / React · 579 bytes · 18 lines | Next.js App Router page and route implementation<br>exports: default export<br>functions/methods (1): L3 function LeadsPage() |
| `app/builder/messages/page.tsx` | TSX / React · 507 bytes · 16 lines | Next.js App Router page and route implementation<br>exports: default export<br>functions/methods (1): L3 function BuilderMessagesPage() |
| `app/builder/page.tsx` | TSX / React · 2,884 bytes · 82 lines | Next.js App Router page and route implementation<br>imports: react, lucide-react<br>exports: default export<br>functions/methods (4): L6 function BuilderDashboard(); L16 callback (inline callback)(); L17 async callback loadData(); L32 callback StatCard({ icon: Icon, label, value }: any) |
| `app/builder/profile/page.tsx` | TSX / React · 3,765 bytes · 104 lines | Next.js App Router page and route implementation<br>imports: react, @/components/ui/button, @/components/ui/input, lucide-react, @/components/account/profile-image-upload, @/components/account/delete-account-section, @/components/account/profile-phone-field<br>exports: default export<br>functions/methods (6): L12 function BuilderProfilePage(); L19 callback (inline callback)(); L20 async callback loadUser(); L40 async callback handleSubmit(e: React.FormEvent); L86 callback (inline callback)(phone); L88 callback (inline callback)(prev: any) |
| `app/builder/properties/page.tsx` | TSX / React · 947 bytes · 28 lines | Next.js App Router page and route implementation<br>imports: next/link, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (1): L7 function PropertiesPage() |
| `app/builder/settings/page.tsx` | TSX / React · 1,149 bytes · 30 lines | Next.js App Router page and route implementation<br>exports: default export<br>functions/methods (1): L3 function BuilderSettingsPage() |
| `app/buy/page.tsx` | TSX / React · 108 bytes · 5 lines | Next.js App Router page and route implementation<br>imports: next/navigation<br>exports: default export<br>functions/methods (1): L3 function BuyPage() |
| `app/buyer/inquiries/page.tsx` | TSX / React · 11,469 bytes · 305 lines | Next.js App Router page and route implementation<br>imports: react, next/link, lucide-react, @/components/ui/button, @/components/ui/badge, @/components/ui/input, @/components/ui/select<br>exports: default export<br>functions/methods (15): L70 function StatCard({ label, value, color }: { label: string; value: number; color: string }); L79 function InquiriesPage(); L89 async callback fetchLeads(pageNum = 1, status = "all"); L108 callback (inline callback)(); L112 callback (inline callback)(l); L122 callback formatDate(d: string); L135 callback (inline callback)(); L157 callback (inline callback)(e); L161 callback (inline callback)(v); L185 callback (inline callback)(); L204 callback (inline callback)(lead); L284 callback (inline callback)(); L284 callback (inline callback)(p); L295 callback (inline callback)(); L295 callback (inline callback)(p) |
| `app/buyer/layout.tsx` | TSX / React · 927 bytes · 32 lines | Next.js App Router layout and route metadata<br>imports: react, next, next/navigation, @/lib/auth, @/components/dashboard/dashboard-layout-wrapper<br>exports: dynamic, revalidate, metadata, default export<br>functions/methods (1): L16 async function BuyerLayout({ children }: { children: React.ReactNode }) |
| `app/buyer/loading.tsx` | TSX / React · 1,520 bytes · 39 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (3): L1 function BuyerDashboardLoading(); L13 callback (inline callback)(i); L25 callback (inline callback)(i) |
| `app/buyer/messages/page.tsx` | TSX / React · 16,473 bytes · 498 lines | Next.js App Router page and route implementation<br>imports: react, lucide-react, @/components/ui/button, @/components/ui/input, @/components/ui/textarea, @/components/ui/label, @/lib/utils<br>exports: default export<br>functions/methods (29): L66 function formatDate(d: string); L74 function formatTime(d: string); L83 function ComposeDialog({ onClose, onCreated, }: { onClose: () => void onCreated: (thread: Thread) => void }); L95 async callback handleSubmit(e: React.FormEvent); L141 callback (inline callback)(e); L151 callback (inline callback)(e); L183 function ThreadPanel({ thread, onReply, }: { thread: Thread onReply: (threadId: string, content: string) => Promise<void> }); L195 callback (inline callback)(); L199 async callback handleSend(); L213 callback handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>); L248 callback (inline callback)(msg); L282 callback (inline callback)(e); L310 function MessagesPage(); L317 async callback fetchThreads(); L328 callback (inline callback)(t); L338 callback (inline callback)(); L343 callback handleCreated(thread: Thread); L344 callback (inline callback)(prev); L349 async callback handleReply(threadId: string, content: string); L360 callback (inline callback)(prev); L361 callback (inline callback)(t); L367 callback (inline callback)(prev); L378 callback (inline callback)(); L397 callback (inline callback)(); L423 callback (inline callback)(); L437 callback (inline callback)(t); L440 callback (inline callback)(m); L444 callback (inline callback)(); L473 callback (inline callback)() |
| `app/buyer/page.tsx` | TSX / React · 2,210 bytes · 52 lines | Next.js App Router page and route implementation<br>imports: lucide-react, @/lib/auth<br>exports: default export<br>functions/methods (2): L4 async function BuyerDashboard(); L13 callback StatCard({ icon: Icon, label, value }: any) |
| `app/buyer/profile/page.tsx` | TSX / React · 7,295 bytes · 189 lines | Next.js App Router page and route implementation<br>imports: react, @/components/ui/button, @/components/ui/input, lucide-react, @/components/account/profile-image-upload, @/components/account/delete-account-section, @/components/account/profile-phone-field<br>exports: default export<br>functions/methods (8): L14 function BuyerProfilePage(); L24 callback (inline callback)(); L25 async callback loadUser(); L45 async callback handleSubmit(e: React.FormEvent); L61 callback (inline callback)(prev: any); L124 callback (inline callback)(e); L141 callback (inline callback)(phone); L143 callback (inline callback)(prev: any) |
| `app/buyer/saved-properties/page.tsx` | TSX / React · 226 bytes · 9 lines | Next.js App Router page and route implementation<br>imports: @/components/favorites/saved-properties-view<br>exports: default export<br>functions/methods (1): L3 function SavedPropertiesPage() |
| `app/buyer/settings/page.tsx` | TSX / React · 1,163 bytes · 30 lines | Next.js App Router page and route implementation<br>exports: default export<br>functions/methods (1): L3 function SettingsPage() |
| `app/buyer/site-visits/page.tsx` | TSX / React · 506 bytes · 15 lines | Next.js App Router page and route implementation<br>imports: @/components/site-visits/visits-list<br>exports: metadata, default export<br>functions/methods (1): L5 function BuyerSiteVisitsPage() |
| `app/career/loading.tsx` | TSX / React · 985 bytes · 24 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L8 callback (inline callback)(i) |
| `app/career/page.tsx` | TSX / React · 7,950 bytes · 189 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, @/components/ui/button, @/components/ui/card, next/link, lucide-react<br>exports: metadata, default export<br>functions/methods (3): L77 function CareerPage(); L107 callback (inline callback)(benefit, index); L133 callback (inline callback)(position, index) |
| `app/compare/page.tsx` | TSX / React · 485 bytes · 16 lines | Next.js App Router page and route implementation<br>imports: next, @/components/property/compare-view<br>exports: metadata, default export<br>functions/methods (1): L10 function ComparePage() |
| `app/contact/layout.tsx` | TSX / React · 315 bytes · 5 lines | Next.js App Router layout and route metadata<br>imports: @/components/seo/breadcrumb-json-ld<br>exports: default export<br>functions/methods (1): L3 function BlogsLayout({ children }: { children: React.ReactNode }) |
| `app/contact/loading.tsx` | TSX / React · 691 bytes · 19 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (1): L1 function Loading() |
| `app/contact/page.tsx` | TSX / React · 5,308 bytes · 117 lines | Next.js App Router page and route implementation<br>imports: next, lucide-react, @/components/layout/header, @/components/forms/contact-form<br>exports: metadata, default export<br>functions/methods (2): L19 function ContactPage(); L105 callback (inline callback)(item, idx) |
| `app/cookie-policy/page.tsx` | TSX / React · 7,172 bytes · 138 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer<br>exports: metadata, default export<br>functions/methods (1): L14 function CookiePolicyPage() |
| `app/dashboard/layout.tsx` | TSX / React · 1,122 bytes · 38 lines | Next.js App Router layout and route metadata<br>imports: react, next, next/navigation, @/lib/auth, @/components/dashboard/dashboard-layout-wrapper<br>exports: dynamic, revalidate, metadata, default export<br>functions/methods (1): L16 async function DashboardLayout({ children }: { children: React.ReactNode }) |
| `app/dashboard/page.tsx` | TSX / React · 482 bytes · 23 lines | Next.js App Router page and route implementation<br>imports: next/navigation, @/lib/auth<br>exports: dynamic, default export<br>functions/methods (1): L6 async function DashboardPage() |
| `app/developer/[slug]/loading.tsx` | TSX / React · 1,949 bytes · 53 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (3): L1 function DeveloperDetailLoading(); L18 callback (inline callback)(i); L39 callback (inline callback)(i) |
| `app/developer/[slug]/page.tsx` | TSX / React · 13,947 bytes · 379 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, next/link, lucide-react, @/components/ui/button, @/components/ui/skeleton, @/lib/utils<br>exports: default export<br>functions/methods (12): L59 function DeveloperDetailPage(); L72 callback (inline callback)(); L73 async callback fetchDeveloper(); L99 callback handlePageChange(newPage: number); L115 callback (inline callback)(i); L227 callback (inline callback)(property); L243 callback (inline callback)(e); L264 callback (inline callback)(e); L321 callback (inline callback)(); L329 callback (inline callback)(_, i); L346 callback (inline callback)(); L361 callback (inline callback)() |
| `app/developers/layout.tsx` | TSX / React · 680 bytes · 23 lines | Next.js App Router layout and route metadata<br>imports: next<br>exports: metadata, default export<br>functions/methods (1): L17 function DevelopersLayout({ children, }: { children: React.ReactNode }) |
| `app/developers/loading.tsx` | TSX / React · 1,726 bytes · 43 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function DevelopersLoading(); L16 callback (inline callback)(i) |
| `app/developers/page.tsx` | TSX / React · 5,033 bytes · 145 lines | Next.js App Router page and route implementation<br>imports: react, next/link, lucide-react, @/components/ui/input, @/components/ui/skeleton, @/lib/utils, next/navigation<br>exports: default export<br>functions/methods (7): L20 function DevelopersPage(); L26 callback (inline callback)(); L27 async callback fetchDevelopers(); L44 callback (inline callback)(dev); L55 callback (inline callback)(i); L86 callback (inline callback)(e); L94 callback (inline callback)(developer) |
| `app/disclaimer/page.tsx` | TSX / React · 7,871 bytes · 122 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer<br>exports: metadata, default export<br>functions/methods (1): L10 function DisclaimerPage() |
| `app/farms/page.tsx` | TSX / React · 13,389 bytes · 307 lines | Next.js App Router page and route implementation<br>imports: react, next/link, @/components/layout/header, @/components/layout/footer, lucide-react<br>exports: default export<br>functions/methods (9): L108 function FarmsPage(); L112 callback (inline callback)(farm); L142 callback (inline callback)(e); L146 callback (inline callback)(type); L155 callback (inline callback)(e); L173 callback (inline callback)(farm); L180 callback (inline callback)(benefit); L200 callback (inline callback)(farm); L232 callback (inline callback)(facility) |
| `app/favorites/loading.tsx` | TSX / React · 875 bytes · 21 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L7 callback (inline callback)(i) |
| `app/favorites/page.tsx` | TSX / React · 655 bytes · 24 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, @/components/favorites/saved-properties-view<br>exports: metadata, default export<br>functions/methods (1): L12 function FavoritesPage() |
| `app/find-agent/page.tsx` | TSX / React · 8,312 bytes · 188 lines | Next.js App Router page and route implementation<br>imports: react, swr, lucide-react, @/components/layout/header, @/components/layout/footer, @/components/associate/associate-card<br>exports: default export<br>functions/methods (9): L14 callback fetcher(url: string); L14 callback (inline callback)(r); L17 function digitsOnly(phone: string); L21 function FindAssociatePage(); L28 callback (inline callback)(associate); L58 callback (inline callback)(e); L68 callback (inline callback)(e); L75 callback (inline callback)(); L103 callback (inline callback)(associate) |
| `app/find-associate/layout.tsx` | TSX / React · 337 bytes · 5 lines | Next.js App Router layout and route metadata<br>imports: @/components/seo/breadcrumb-json-ld<br>exports: default export<br>functions/methods (1): L3 function FindAssociateLayout({ children }: { children: React.ReactNode }) |
| `app/find-associate/page.tsx` | TSX / React · 6,608 bytes · 154 lines | Next.js App Router page and route implementation<br>imports: react, swr, lucide-react, @/components/layout/header, @/components/layout/footer, @/components/associate/associate-card<br>exports: default export<br>functions/methods (9): L14 callback fetcher(url: string); L14 callback (inline callback)(r); L16 function FindAssociatePage(); L23 callback (inline callback)(associate); L53 callback (inline callback)(e); L63 callback (inline callback)(e); L70 callback (inline callback)(); L98 callback (inline callback)(associate); L112 callback (inline callback)() |
| `app/globals.css` | CSS stylesheet · 51,927 bytes · 2,183 lines | Global or feature-level stylesheet |
| `app/grievance-redressal/page.tsx` | TSX / React · 7,878 bytes · 140 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer<br>exports: metadata, default export<br>functions/methods (1): L14 function GrievanceRedressalPage() |
| `app/guides/[state]/[policy]/page.tsx` | TSX / React · 6,752 bytes · 99 lines | Next.js App Router page and route implementation<br>imports: next, next/link, next/navigation, lucide-react, v0-cms/react, @/components/guides/guide-ui, @/lib/cms, @/lib/land-guides<br>exports: generateStaticParams, generateMetadata, default export<br>functions/methods (9): L12 async function generateStaticParams(); L15 callback (inline callback)(state); L15 callback (inline callback)(policy); L16 callback (inline callback)(article); L16 callback (inline callback)(article); L20 async function generateMetadata({ params }: RouteParams); L41 async function LandPolicyDetailPage({ params }: RouteParams); L82 callback (inline callback)(item); L86 callback (inline callback)(item) |
| `app/guides/[state]/page.tsx` | TSX / React · 3,491 bytes · 65 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, @/components/guides/guide-ui, @/components/guides/guide-article-card, @/lib/cms, @/lib/land-guides<br>exports: generateStaticParams, generateMetadata, default export<br>functions/methods (7): L10 function generateStaticParams(); L11 callback (inline callback)({ slug }); L14 async function generateMetadata({ params }: RouteParams); L25 async function StateLandGuidesPage({ params }: RouteParams); L30 callback (inline callback)(article); L39 callback (inline callback)(policy); L48 callback (inline callback)(article) |
| `app/guides/page.tsx` | TSX / React · 2,658 bytes · 37 lines | Next.js App Router page and route implementation<br>imports: next, lucide-react, @/components/guides/guide-ui, @/lib/cms, @/lib/land-guides<br>exports: metadata, default export<br>functions/methods (4): L13 async function LandGuidesPage(); L14 callback (inline callback)(article); L25 callback (inline callback)(state); L26 callback (inline callback)(article) |
| `app/gurugram-master-plan/page.tsx` | TSX / React · 10,371 bytes · 224 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, @/components/ui/button, @/components/ui/card, next/link, lucide-react<br>exports: metadata, default export<br>functions/methods (3): L75 function GurugramMasterPlanPage(); L115 callback (inline callback)(highlight, index); L141 callback (inline callback)(zone, index) |
| `app/help/[slug]/page.tsx` | TSX / React · 4,657 bytes · 108 lines | Next.js App Router page and route implementation<br>imports: next/link, next/navigation, lucide-react, @/lib/auth, @/components/ui/accordion, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/lib/help-content, @/lib/help-articles<br>exports: dynamic, default export<br>functions/methods (9): L14 async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }); L21 callback (inline callback)(item); L25 callback (inline callback)(relatedSlug); L25 callback (inline callback)(item); L26 callback (inline callback)(item); L27 callback (inline callback)(item); L57 callback (inline callback)(step, index); L73 callback (inline callback)(faq, index); L87 callback (inline callback)(item) |
| `app/help/layout.tsx` | TSX / React · 1,020 bytes · 27 lines | Next.js App Router layout and route metadata<br>imports: react, next, next/navigation, @/lib/auth, @/components/dashboard/dashboard-layout-wrapper, @/lib/help-content<br>exports: dynamic, revalidate, metadata, default export<br>functions/methods (1): L17 async function HelpLayout({ children }: { children: React.ReactNode }) |
| `app/help/page.tsx` | TSX / React · 577 bytes · 15 lines | Next.js App Router page and route implementation<br>imports: next/navigation, @/lib/auth, @/components/help/help-center, @/lib/help-content, @/lib/help-articles<br>exports: dynamic, default export<br>functions/methods (1): L9 async function HelpPage() |
| `app/how-it-works/layout.tsx` | TSX / React · 330 bytes · 5 lines | Next.js App Router layout and route metadata<br>imports: @/components/seo/breadcrumb-json-ld<br>exports: default export<br>functions/methods (1): L3 function HowItWorksLayout({ children }: { children: React.ReactNode }) |
| `app/how-it-works/page.tsx` | TSX / React · 8,376 bytes · 193 lines | Next.js App Router page and route implementation<br>imports: next, next/script, next/link, lucide-react, @/components/ui/button, @/lib/schema-markup-generator<br>exports: metadata, default export<br>functions/methods (3): L70 function HowItWorksPage(); L85 callback (inline callback)(schema, index); L135 callback (inline callback)(stage) |
| `app/investments/layout.tsx` | TSX / React · 329 bytes · 5 lines | Next.js App Router layout and route metadata<br>imports: @/components/seo/breadcrumb-json-ld<br>exports: default export<br>functions/methods (1): L3 function InvestmentsLayout({ children }: { children: React.ReactNode }) |
| `app/investments/page.tsx` | TSX / React · 13,706 bytes · 321 lines | Next.js App Router page and route implementation<br>imports: react, next/link, @/components/layout/header, @/components/layout/footer, lucide-react<br>exports: default export<br>functions/methods (11): L69 function InvestmentsPage(); L81 callback (inline callback)(_, i); L104 callback (inline callback)(option, idx); L107 callback (inline callback)(); L125 callback (inline callback)(highlight); L149 callback (inline callback)(e); L167 callback (inline callback)(e); L178 callback (inline callback)(y); L181 callback (inline callback)(); L244 callback (inline callback)(data); L292 callback (inline callback)(item, idx) |
| `app/land/abadi-land/page.tsx` | TSX / React · 2,073 bytes · 53 lines | Next.js App Router page and route implementation<br>imports: next, @/components/land/land-type-page-template<br>exports: metadata, default export<br>functions/methods (1): L51 function AbadiLandPage() |
| `app/land/agricultural/page.tsx` | TSX / React · 2,090 bytes · 53 lines | Next.js App Router page and route implementation<br>imports: next, @/components/land/land-type-page-template<br>exports: metadata, default export<br>functions/methods (1): L51 function AgriculturalLandPage() |
| `app/land/commercial-plot/page.tsx` | TSX / React · 2,060 bytes · 53 lines | Next.js App Router page and route implementation<br>imports: next, @/components/land/land-type-page-template<br>exports: metadata, default export<br>functions/methods (1): L51 function CommercialLandPage() |
| `app/land/farmland/page.tsx` | TSX / React · 1,902 bytes · 53 lines | Next.js App Router page and route implementation<br>imports: next, @/components/land/land-type-page-template<br>exports: metadata, default export<br>functions/methods (1): L51 function FarmlandPage() |
| `app/land/industrial/page.tsx` | TSX / React · 2,038 bytes · 53 lines | Next.js App Router page and route implementation<br>imports: next, @/components/land/land-type-page-template<br>exports: metadata, default export<br>functions/methods (1): L51 function IndustrialLandPage() |
| `app/land/residential-plot/page.tsx` | TSX / React · 2,031 bytes · 53 lines | Next.js App Router page and route implementation<br>imports: next, @/components/land/land-type-page-template<br>exports: metadata, default export<br>functions/methods (1): L51 function ResidentialLandPage() |
| `app/land/vacant/page.tsx` | TSX / React · 1,999 bytes · 53 lines | Next.js App Router page and route implementation<br>imports: next, @/components/land/land-type-page-template<br>exports: metadata, default export<br>functions/methods (1): L51 function VacantLandPage() |
| `app/layout.tsx` | TSX / React · 10,559 bytes · 301 lines | Next.js App Router layout and route metadata<br>imports: react, next, next/font/google, next/script, next/headers, @/components/i18n/language-provider, @/lib/i18n/shared, ./globals.css, @/components/layout/frontend-layout, @/components/ui/sonner, @/components/layout/custom-head-tags, @/components/layout/head-tags-injector, … (13 total)<br>exports: revalidate, metadata, viewport, default export<br>functions/methods (1): L128 async function RootLayout({ children, }: Readonly<{ children: React.ReactNode }>) |
| `app/loading.tsx` | TSX / React · 1,319 bytes · 34 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L14 callback (inline callback)(i) |
| `app/location/[slug]/loading.tsx` | TSX / React · 2,049 bytes · 55 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (3): L1 function LocationDetailLoading(); L17 callback (inline callback)(i); L35 callback (inline callback)(i) |
| `app/location/[slug]/page.tsx` | TSX / React · 24,960 bytes · 609 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, next/link, lucide-react, @/components/ui/button, @/components/ui/skeleton, @/lib/utils, @/components/property/location-hero, @/components/property/luxury-property-card, @/components/layout/header, @/components/layout/footer<br>exports: default export<br>functions/methods (36): L94 function LocationPage(); L121 callback buildQueryString(); L123 callback (inline callback)([key, value]); L130 callback (inline callback)(); L131 async callback fetchData(); L152 callback updateFilter(key: string, value: string); L158 callback (inline callback)([k, v]); L166 callback clearAllFilters(); L180 callback handlePageChange(page: number); L182 callback (inline callback)([k, v]); L190 callback handleViewChange(mode: 'grid' \| 'list'); L193 callback (inline callback)([k, v]); L202 callback (inline callback)([key, value]); L216 callback (inline callback)(_, i); L282 callback (inline callback)(e); L286 callback (inline callback)(t); L293 callback (inline callback)(e); L297 callback (inline callback)(s); L304 callback (inline callback)(e); L317 callback (inline callback)(b); L326 callback (inline callback)(); L363 callback (inline callback)(e); L367 callback (inline callback)(s); L378 callback (inline callback)(e); L388 callback (inline callback)(e); L398 callback (inline callback)(e); L410 callback (inline callback)(e); L419 callback (inline callback)(e); L442 callback (inline callback)(); L453 callback (inline callback)(); L474 callback (inline callback)(property); L480 callback (inline callback)(property); L536 callback (inline callback)(); L546 callback (inline callback)(_, i); L561 callback (inline callback)(); L577 callback (inline callback)() |
| `app/manifest.ts` | TypeScript · 2,703 bytes · 82 lines | Project configuration, source, or static asset<br>imports: next<br>exports: default export<br>functions/methods (1): L3 function manifest() |
| `app/messages/page.tsx` | TSX / React · 2,050 bytes · 72 lines | Next.js App Router page and route implementation<br>imports: @/components/layout/header, @/components/layout/footer, react, lucide-react, next/link, @/components/ui/button<br>exports: default export<br>functions/methods (3): L10 function MessagesPage(); L14 callback (inline callback)(); L15 async callback checkAuth() |
| `app/news/[slug]/loading.tsx` | TSX / React · 1,098 bytes · 28 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (1): L1 function Loading() |
| `app/news/[slug]/page.tsx` | TSX / React · 4,155 bytes · 126 lines | Next.js App Router page and route implementation<br>imports: next/link, @/components/layout/header, @/components/layout/footer, lucide-react, react, @/components/ui/button<br>exports: default export<br>functions/methods (4): L11 function NewsDetailPage({ params }: { params: { slug: string } }); L15 callback (inline callback)(); L16 async callback loadArticle(); L100 callback (inline callback)(i) |
| `app/news/layout.tsx` | TSX / React · 640 bytes · 23 lines | Next.js App Router layout and route metadata<br>imports: next<br>exports: metadata, default export<br>functions/methods (1): L17 function NewsLayout({ children, }: { children: React.ReactNode }) |
| `app/news/loading.tsx` | TSX / React · 857 bytes · 21 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L7 callback (inline callback)(i) |
| `app/news/page.tsx` | TSX / React · 3,865 bytes · 102 lines | Next.js App Router page and route implementation<br>imports: next/link, lucide-react, react, @/components/layout/header, @/components/layout/footer<br>exports: default export<br>functions/methods (8): L9 function NewsPage(); L14 callback (inline callback)(); L15 async callback loadNews(); L46 callback (inline callback)(article); L82 callback (inline callback)(); L82 callback (inline callback)(p); L90 callback (inline callback)(); L90 callback (inline callback)(p) |
| `app/office-space/[slug]/loading.tsx` | TSX / React · 1,978 bytes · 48 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function OfficeSpaceDetailLoading(); L26 callback (inline callback)(i) |
| `app/office-space/[slug]/page.tsx` | TSX / React · 7,646 bytes · 273 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, mongodb, next/script, @/components/property/office-space-detail-client, @/lib/utils<br>exports: generateMetadata, default export<br>functions/methods (4): L44 async function getOfficeSpace(slug: string); L93 async function getDeveloper(developerId: string); L120 async function generateMetadata({ params }: { params: Promise<{ slug: string }> }); L192 async function OfficeSpaceDetailPage({ params }: { params: Promise<{ slug: string }> }) |
| `app/office-space/page.tsx` | TSX / React · 21,538 bytes · 505 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, next/link, lucide-react, @/components/layout/header, @/components/layout/footer, @/components/property/luxury-property-card, swr, @/lib/utils<br>exports: default export<br>functions/methods (27): L24 callback fetcher(url: string); L24 callback (inline callback)(res); L94 function OfficeSpacePage(); L109 callback buildQueryString(); L114 callback (inline callback)(type); L136 callback updateFilter(key: string, value: string); L146 callback clearFilters(); L153 callback getOfficeInfo(property: Property); L225 callback (inline callback)(); L245 callback (inline callback)(e); L248 callback (inline callback)(opt); L258 callback (inline callback)(); L271 callback (inline callback)(); L296 callback (inline callback)(e); L299 callback (inline callback)(opt); L312 callback (inline callback)(e); L315 callback (inline callback)(opt); L328 callback (inline callback)(e); L331 callback (inline callback)(opt); L345 callback (inline callback)(e); L371 callback (inline callback)(_, i); L393 callback (inline callback)(property); L399 callback (inline callback)(t); L407 callback (inline callback)(property); L419 callback (inline callback)(t); L466 callback (inline callback)(g); L471 callback (inline callback)(f) |
| `app/offline/page.tsx` | TSX / React · 164 bytes · 5 lines | Next.js App Router page and route implementation<br>imports: @/components/mobile/offline-connection-screen<br>exports: default export<br>functions/methods (1): L3 function OfflinePage() |
| `app/page.tsx` | TSX / React · 6,895 bytes · 188 lines | Next.js App Router page and route implementation<br>imports: react, next/headers, next/dynamic, @/components/mobile/median-home-page, @/components/sections/banner-image, @/components/sections/trust-highlights, @/components/sections/category-chips, @/lib/median-server, @/lib/models<br>exports: revalidate, default export<br>functions/methods (38): L12 callback (inline callback)(); L14 callback loading(); L31 callback (inline callback)(); L33 callback loading(); L36 callback (inline callback)(); L38 callback loading(); L41 callback (inline callback)(); L42 callback (inline callback)(); L44 callback (inline callback)(); L46 callback loading(); L49 callback (inline callback)(); L51 callback loading(); L54 callback (inline callback)(); L56 callback loading(); L59 callback (inline callback)(); L61 callback loading(); L64 callback (inline callback)(); L66 callback loading(); L69 callback (inline callback)(); L71 callback loading(); L74 callback (inline callback)(); L76 callback loading(); L79 callback (inline callback)(); L81 callback loading(); L84 callback (inline callback)(); L86 callback loading(); L89 callback (inline callback)(); L91 callback loading(); L94 callback (inline callback)(); L96 callback loading(); L99 callback (inline callback)(); L101 callback loading(); L104 callback (inline callback)(); L106 callback loading(); L109 function WebsiteHome(); L172 async function Home({ searchParams, }: { searchParams: Promise<Record<string, string \| string[] \| undefined>> }); L178 callback (inline callback)(requestHeaders); L183 callback (inline callback)(type) |
| `app/portfolio/page.tsx` | TSX / React · 7,118 bytes · 184 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, @/components/ui/card<br>exports: metadata, default export<br>functions/methods (4): L86 function PortfolioPage(); L106 callback (inline callback)(cat); L122 callback (inline callback)(project); L148 callback (inline callback)(_, i) |
| `app/pricing/layout.tsx` | TSX / React · 324 bytes · 5 lines | Next.js App Router layout and route metadata<br>imports: @/components/seo/breadcrumb-json-ld<br>exports: default export<br>functions/methods (1): L3 function PricingLayout({ children }: { children: React.ReactNode }) |
| `app/pricing/page.tsx` | TSX / React · 13,327 bytes · 261 lines | Next.js App Router page and route implementation<br>imports: next, next/script, next/link, lucide-react, @/components/ui/button, @/lib/schema-markup-generator, @/components/pricing/showcase-plans<br>exports: metadata, default export<br>functions/methods (6): L24 function PricingPage(); L39 callback (inline callback)(schema, index); L89 callback (inline callback)(item); L117 callback (inline callback)(item); L152 callback (inline callback)(plan); L210 callback (inline callback)(item) |
| `app/privacy-policy/page.tsx` | TSX / React · 9,741 bytes · 198 lines | Next.js App Router page and route implementation<br>imports: next<br>exports: metadata, default export<br>functions/methods (1): L11 function PrivacyPolicyPage() |
| `app/properties/[id]/loading.tsx` | TSX / React · 2,261 bytes · 52 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L40 callback (inline callback)(i) |
| `app/properties/[id]/page.tsx` | TSX / React · 7,002 bytes · 229 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, mongodb, next/script, @/lib/schema-markup-generator, @/components/property/property-detail-client, @/components/property/listing-under-review, @/lib/auth, @/lib/utils, @/lib/land-records<br>exports: generateMetadata, default export<br>functions/methods (5): L49 async function getProperty(id: string); L80 async function getDeveloper(developerId: string); L107 async function generateMetadata({ params }: { params: Promise<{ id: string }> }); L177 async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }); L210 callback (inline callback)(schema, index) |
| `app/properties/[id]/preview/page.tsx` | TSX / React · 1,812 bytes · 65 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation<br>exports: default export<br>functions/methods (3): L16 function PropertyPreviewPage(); L21 callback (inline callback)(); L22 async callback fetchProperty() |
| `app/properties/[id]/reviews/page.tsx` | TSX / React · 3,751 bytes · 120 lines | Next.js App Router page and route implementation<br>imports: react, @/components/layout/header, @/components/layout/footer, next/navigation, @/components/ui/button, @/components/ui/textarea, lucide-react<br>exports: default export<br>functions/methods (9): L13 function PropertyReviewPage({ params }: { params: { id: string } }); L20 callback (inline callback)(); L21 async callback checkAuth(); L40 callback (inline callback)(); L48 async callback handleSubmit(e: React.FormEvent); L81 callback (inline callback)(star); L85 callback (inline callback)(); L99 callback (inline callback)(e); L107 callback (inline callback)() |
| `app/properties/category/[category]/page.tsx` | TSX / React · 4,063 bytes · 98 lines | Next.js App Router page and route implementation<br>imports: @/components/layout/header, @/components/layout/footer, next/link, lucide-react, react, @/lib/utils<br>exports: default export<br>functions/methods (4): L10 function CategoryPage({ params }: { params: { category: string } }); L14 callback (inline callback)(); L15 async callback loadProperties(); L48 callback (inline callback)(prop) |
| `app/properties/commercial/[slug]/loading.tsx` | TSX / React · 2,105 bytes · 47 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L27 callback (inline callback)(i) |
| `app/properties/commercial/[slug]/page.tsx` | TSX / React · 7,821 bytes · 263 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, mongodb, @/lib/schema-markup-generator, @/components/property/property-detail-client, @/lib/utils, @/lib/land-records, next/script<br>exports: generateMetadata, default export<br>functions/methods (8): L20 function getPropertyTypeSlug(propertyType: string); L25 callback (inline callback)(t); L32 function getPropertyTypeDisplayName(slug: string); L79 async function getProperty(slug: string); L110 async function getDeveloper(developerId: string); L139 async function generateMetadata({ params }: { params: Promise<{ slug: string }> }); L210 async function PropertyDetailPage({ params }: { params: Promise<{ slug: string }> }); L239 callback (inline callback)(schema, index) |
| `app/properties/commercial/page.tsx` | TSX / React · 11,424 bytes · 255 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, next/link, lucide-react, @/components/layout/header, @/components/layout/footer, @/components/property/luxury-property-card, swr, @/lib/utils<br>exports: default export<br>functions/methods (12): L13 callback fetcher(url: string); L13 callback (inline callback)(res); L47 function CommercialPropertiesPage(); L57 callback buildQueryString(); L58 callback (inline callback)(type); L130 callback (inline callback)(e); L137 callback (inline callback)(opt); L147 callback (inline callback)(); L161 callback (inline callback)(); L184 callback (inline callback)(_, i); L201 callback (inline callback)(property); L207 callback (inline callback)(property) |
| `app/properties/lands/[slug]/loading.tsx` | TSX / React · 2,105 bytes · 47 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L27 callback (inline callback)(i) |
| `app/properties/lands/[slug]/page.tsx` | TSX / React · 7,816 bytes · 263 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, mongodb, @/lib/schema-markup-generator, @/components/property/property-detail-client, @/lib/utils, @/lib/land-records, next/script<br>exports: generateMetadata, default export<br>functions/methods (8): L20 function getPropertyTypeSlug(propertyType: string); L25 callback (inline callback)(t); L32 function getPropertyTypeDisplayName(slug: string); L79 async function getProperty(slug: string); L110 async function getDeveloper(developerId: string); L139 async function generateMetadata({ params }: { params: Promise<{ slug: string }> }); L210 async function PropertyDetailPage({ params }: { params: Promise<{ slug: string }> }); L239 callback (inline callback)(schema, index) |
| `app/properties/lands/layout.tsx` | TSX / React · 430 bytes · 14 lines | Next.js App Router layout and route metadata<br>imports: next<br>exports: metadata, default export<br>functions/methods (1): L12 function LandsLayout({ children }: { children: React.ReactNode }) |
| `app/properties/lands/page.tsx` | TSX / React · 11,505 bytes · 256 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, next/link, lucide-react, @/components/layout/header, @/components/layout/footer, @/components/property/luxury-property-card, swr, @/lib/utils<br>exports: default export<br>functions/methods (12): L13 callback fetcher(url: string); L13 callback (inline callback)(res); L47 function LandsPropertiesPage(); L57 callback buildQueryString(); L58 callback (inline callback)(type); L131 callback (inline callback)(e); L138 callback (inline callback)(opt); L148 callback (inline callback)(); L162 callback (inline callback)(); L185 callback (inline callback)(_, i); L202 callback (inline callback)(property); L208 callback (inline callback)(property) |
| `app/properties/layout.tsx` | TSX / React · 1,068 bytes · 24 lines | Next.js App Router layout and route metadata<br>imports: next, @/components/seo/breadcrumb-json-ld<br>exports: metadata, default export<br>functions/methods (1): L18 function PropertiesLayout({ children, }: { children: React.ReactNode }) |
| `app/properties/loading.tsx` | TSX / React · 2,105 bytes · 47 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L27 callback (inline callback)(i) |
| `app/properties/location/[state]/page.tsx` | TSX / React · 5,274 bytes · 125 lines | Next.js App Router page and route implementation<br>imports: @/components/layout/header, @/components/layout/footer, next/link, lucide-react, @/components/ui/button, react, @/lib/utils<br>exports: default export<br>functions/methods (8): L11 function LocationPage({ params }: { params: { state: string } }); L16 callback (inline callback)(); L17 async callback loadProperties(); L56 callback (inline callback)(property); L109 callback (inline callback)(); L109 callback (inline callback)(p); L115 callback (inline callback)(); L115 callback (inline callback)(p) |
| `app/properties/page.tsx` | TSX / React · 26,023 bytes · 620 lines | Next.js App Router page and route implementation<br>imports: next/link, next/navigation, lucide-react, @/components/ui/button, react, swr, @/lib/utils, @/lib/models<br>exports: default export<br>functions/methods (47): L15 callback fetcher(url: string); L15 callback (inline callback)(res); L37 callback (inline callback)(u); L48 callback (inline callback)(t); L76 function PropertyCard({ property }: { property: Property }); L116 callback (inline callback)(e); L170 function PropertiesContent(); L202 callback (inline callback)(); L204 callback (inline callback)([key, value]); L221 callback updateFilter(key: string, value: string); L225 callback (inline callback)([k, v]); L230 callback clearAllFilters(); L232 callback (inline callback)(k); L238 callback goToPage(newPage: number); L240 callback (inline callback)([k, v]); L246 callback (inline callback)([key, value]); L250 callback toggleBoolFilter(key: string, current: string); L284 callback (inline callback)(e); L293 callback (inline callback)(e); L297 callback (inline callback)(t); L306 callback (inline callback)(e); L314 callback (inline callback)(b); L321 callback (inline callback)(e); L325 callback (inline callback)(u); L333 callback (inline callback)(); L365 callback (inline callback)(e); L375 callback (inline callback)(e); L392 callback (inline callback)(e); L402 callback (inline callback)(e); L415 callback (inline callback)(e); L419 callback (inline callback)(o); L428 callback (inline callback)(e); L432 callback (inline callback)(f); L446 callback (inline callback)(e); L463 callback (inline callback)({ key, label }); L466 callback (inline callback)(); L506 callback (inline callback)(e); L509 callback (inline callback)(s); L515 callback (inline callback)(); L521 callback (inline callback)(); L533 callback (inline callback)(i); L559 callback (inline callback)(property); L570 callback (inline callback)(); L577 callback (inline callback)(_, i); L586 callback (inline callback)(); L601 callback (inline callback)(); L614 function PropertiesPage() |
| `app/properties/residential/[slug]/loading.tsx` | TSX / React · 2,105 bytes · 47 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L27 callback (inline callback)(i) |
| `app/properties/residential/[slug]/page.tsx` | TSX / React · 7,822 bytes · 263 lines | Next.js App Router page and route implementation<br>imports: next, next/navigation, mongodb, @/lib/schema-markup-generator, @/components/property/property-detail-client, @/lib/utils, @/lib/land-records, next/script<br>exports: generateMetadata, default export<br>functions/methods (8): L20 function getPropertyTypeSlug(propertyType: string); L25 callback (inline callback)(t); L32 function getPropertyTypeDisplayName(slug: string); L79 async function getProperty(slug: string); L110 async function getDeveloper(developerId: string); L139 async function generateMetadata({ params }: { params: Promise<{ slug: string }> }); L210 async function PropertyDetailPage({ params }: { params: Promise<{ slug: string }> }); L239 callback (inline callback)(schema, index) |
| `app/properties/residential/page.tsx` | TSX / React · 11,422 bytes · 252 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, next/link, lucide-react, @/components/layout/header, @/components/layout/footer, @/components/property/luxury-property-card, swr, @/lib/utils<br>exports: default export<br>functions/methods (12): L13 callback fetcher(url: string); L13 callback (inline callback)(res); L47 function ResidentialPropertiesPage(); L57 callback buildQueryString(); L58 callback (inline callback)(type); L127 callback (inline callback)(e); L134 callback (inline callback)(opt); L144 callback (inline callback)(); L158 callback (inline callback)(); L181 callback (inline callback)(_, i); L198 callback (inline callback)(property); L204 callback (inline callback)(property) |
| `app/properties/types/[type]/page.tsx` | TSX / React · 13,406 bytes · 321 lines | Next.js App Router page and route implementation<br>imports: react, next/navigation, next/link, lucide-react, @/components/layout/header, @/components/layout/footer, @/components/property/luxury-property-card, swr, @/lib/utils<br>exports: default export<br>functions/methods (13): L13 callback fetcher(url: string); L13 callback (inline callback)(res); L111 function PropertyTypePage(); L123 callback buildQueryString(); L131 callback (inline callback)(v); L138 callback (inline callback)(c); L196 callback (inline callback)(e); L203 callback (inline callback)(opt); L213 callback (inline callback)(); L227 callback (inline callback)(); L250 callback (inline callback)(_, i); L267 callback (inline callback)(property); L273 callback (inline callback)(property) |
| `app/property-management/page.tsx` | TSX / React · 14,329 bytes · 350 lines | Next.js App Router page and route implementation<br>imports: react, lucide-react, @/components/layout/header, @/components/layout/footer<br>exports: default export<br>functions/methods (9): L110 function PropertyManagementPage(); L119 callback handleInputChange(e:any); L121 callback (inline callback)(prev); L124 callback handleSubmit(e:any); L148 callback (inline callback)(service); L215 callback (inline callback)(plan); L226 callback (inline callback)(feature); L243 callback (inline callback)(study); L262 callback (inline callback)(step) |
| `app/quote/page.tsx` | TSX / React · 1,434 bytes · 43 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, @/components/forms/quote-form<br>exports: metadata, default export<br>functions/methods (1): L19 function QuotePage() |
| `app/robots.ts` | TypeScript · 520 bytes · 26 lines | Project configuration, source, or static asset<br>imports: next<br>exports: default export<br>functions/methods (1): L3 function robots() |
| `app/search/loading.tsx` | TSX / React · 1,869 bytes · 52 lines | Next.js App Router loading/error boundary UI<br>imports: @/components/ui/skeleton<br>exports: default export<br>functions/methods (3): L3 function SearchLoading(); L16 callback (inline callback)(i); L27 callback (inline callback)(i) |
| `app/search/page.tsx` | TSX / React · 238 bytes · 12 lines | Next.js App Router page and route implementation<br>imports: react, @/components/search/search-content<br>exports: default export<br>functions/methods (1): L6 function SearchPage() |
| `app/sell/layout.tsx` | TSX / React · 313 bytes · 5 lines | Next.js App Router layout and route metadata<br>imports: @/components/seo/breadcrumb-json-ld<br>exports: default export<br>functions/methods (1): L3 function SellLayout({ children }: { children: React.ReactNode }) |
| `app/sell/page.tsx` | TSX / React · 16,687 bytes · 414 lines | Next.js App Router page and route implementation<br>imports: react, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (29): L60 function SellPage(); L67 callback set(key: keyof FormData, value: string); L68 callback (inline callback)(prev); L70 callback toggleFacility(f: string); L71 callback (inline callback)(prev); L74 callback (inline callback)(x); L78 callback canAdvance(); L86 async callback handleSubmit(); L130 callback (inline callback)(); L154 callback (inline callback)(label, idx); L189 callback (inline callback)(t); L193 callback (inline callback)(); L212 callback (inline callback)(e); L218 callback (inline callback)(e); L219 callback (inline callback)(u); L234 callback (inline callback)(e); L236 callback (inline callback)(s); L247 callback (inline callback)(e); L257 callback (inline callback)(e); L271 callback (inline callback)(f); L283 callback (inline callback)(); L297 callback (inline callback)(e); L314 callback (inline callback)(e); L324 callback (inline callback)(e); L334 callback (inline callback)(e); L343 callback (inline callback)(t); L364 callback (inline callback)(); L374 callback (inline callback)(); L399 callback (inline callback)({ icon: Icon, title, desc }) |
| `app/services/advisory/page.tsx` | TSX / React · 12,123 bytes · 283 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, next/link, @/components/ui/button, @/components/services/service-enquiry-form, lucide-react<br>exports: metadata, default export<br>functions/methods (4): L96 function PropertyAdvisoryPage(); L163 callback (inline callback)(feature, idx); L187 callback (inline callback)(item, idx); L214 callback (inline callback)(benefit, idx) |
| `app/services/after-sales/page.tsx` | TSX / React · 16,469 bytes · 391 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, next/link, @/components/ui/button, @/components/services/service-enquiry-form, lucide-react<br>exports: metadata, default export<br>functions/methods (7): L145 function AfterSalesSupportPage(); L211 callback (inline callback)(service, idx); L219 callback (inline callback)(feature, fidx); L242 callback (inline callback)(pkg, idx); L263 callback (inline callback)(feature, fidx); L297 callback (inline callback)(item, idx); L322 callback (inline callback)(benefit, idx) |
| `app/services/builder-partnerships/page.tsx` | TSX / React · 14,456 bytes · 322 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, next/link, @/components/ui/button, @/components/services/service-enquiry-form, lucide-react<br>exports: metadata, default export<br>functions/methods (5): L108 function BuilderPartnershipsPage(); L174 callback (inline callback)(benefit, idx); L198 callback (inline callback)(partner, idx); L226 callback (inline callback)(offer, idx); L287 callback (inline callback)(item, idx) |
| `app/services/commercial/page.tsx` | TSX / React · 14,736 bytes · 324 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, next/link, @/components/ui/button, @/components/services/service-enquiry-form, lucide-react<br>exports: metadata, default export<br>functions/methods (6): L100 function CommercialRealEstatePage(); L166 callback (inline callback)(type, idx); L176 callback (inline callback)(feature, fidx); L201 callback (inline callback)(location, idx); L230 callback (inline callback)(item, idx); L255 callback (inline callback)(benefit, idx) |
| `app/services/home-loans/page.tsx` | TSX / React · 11,377 bytes · 276 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, next/link, @/components/ui/button, @/components/services/service-enquiry-form, lucide-react<br>exports: metadata, default export<br>functions/methods (5): L106 function HomeLoanAssistancePage(); L172 callback (inline callback)(bank, idx); L193 callback (inline callback)(feature, idx); L213 callback (inline callback)(item, idx); L241 callback (inline callback)(item, idx) |
| `app/services/investment/page.tsx` | TSX / React · 12,759 bytes · 291 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, next/link, @/components/ui/button, @/components/services/service-enquiry-form, lucide-react<br>exports: metadata, default export<br>functions/methods (4): L100 function InvestmentConsultingPage(); L166 callback (inline callback)(type, idx); L197 callback (inline callback)(feature, idx); L222 callback (inline callback)(benefit, idx) |
| `app/services/legal/page.tsx` | TSX / React · 11,923 bytes · 284 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, next/link, @/components/ui/button, @/components/services/service-enquiry-form, lucide-react<br>exports: metadata, default export<br>functions/methods (5): L99 function LegalAssistancePage(); L165 callback (inline callback)(service, idx); L190 callback (inline callback)(doc, idx); L203 callback (inline callback)(item, idx); L239 callback (inline callback)(item, idx) |
| `app/services/loading.tsx` | TSX / React · 1,029 bytes · 23 lines | Next.js App Router loading/error boundary UI<br>exports: default export<br>functions/methods (2): L1 function Loading(); L9 callback (inline callback)(i) |
| `app/services/nri/page.tsx` | TSX / React · 12,365 bytes · 288 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, next/link, @/components/ui/button, @/components/services/service-enquiry-form, lucide-react<br>exports: metadata, default export<br>functions/methods (6): L100 function NRIServicesPage(); L162 callback (inline callback)(country, idx); L185 callback (inline callback)(feature, idx); L209 callback (inline callback)(item, idx); L234 callback (inline callback)(benefit, idx); L254 callback (inline callback)(item, idx) |
| `app/services/page.tsx` | TSX / React · 16,728 bytes · 413 lines | Next.js App Router page and route implementation<br>imports: next, @/components/layout/header, @/components/layout/footer, next/link, @/components/ui/button, lucide-react<br>exports: metadata, default export<br>functions/methods (6): L185 function ServicesPage(); L225 callback (inline callback)(stat, idx); L246 callback (inline callback)(service); L270 callback (inline callback)(feature, idx); L301 callback (inline callback)(item, idx); L340 callback (inline callback)(item, idx) |
| `app/showcase/[slug]/layout.tsx` | TSX / React · 1,314 bytes · 40 lines | Next.js App Router layout and route metadata<br>imports: react, next/font/google, ./showcase.css<br>exports: default export<br>functions/methods (1): L31 function ShowcaseLayout({ children }: { children: React.ReactNode }) |
| `app/showcase/[slug]/page.tsx` | TSX / React · 13,823 bytes · 249 lines | Next.js App Router page and route implementation<br>imports: next, next/image, next/link, next/navigation, lucide-react, @/lib/mongodb, @/lib/digital-showcases, @/lib/utils, @/components/showcase/showcase-gallery, @/components/showcase/showcase-motion, @/components/showcase/showcase-enquiry<br>exports: generateMetadata, default export<br>functions/methods (10): L15 callback humanize(value: unknown); L17 async function generateMetadata({ params }: Props); L36 async function ShowcasePage({ params }: Props); L46 callback (inline callback)(image, index, all); L56 callback (inline callback)(item: unknown); L66 callback availability(value: unknown); L75 callback (inline callback)([, value]); L135 callback (inline callback)({ icon: Icon, label, value }); L164 callback (inline callback)(item); L180 callback (inline callback)([label, value]) |
| `app/showcase/[slug]/showcase.css` | CSS stylesheet · 598 bytes · 31 lines | Global or feature-level stylesheet |
| `app/site-map/page.tsx` | TSX / React · 4,797 bytes · 135 lines | Next.js App Router page and route implementation<br>imports: next, next/link, lucide-react, @/components/layout/header, @/components/layout/footer<br>exports: metadata, default export<br>functions/methods (3): L75 function SiteMapPage(); L102 callback (inline callback)(section); L116 callback (inline callback)(link) |
| `app/sitemap.ts` | TypeScript · 8,906 bytes · 324 lines | Project configuration, source, or static asset<br>imports: next, mongodb, @/lib/land-guides<br>exports: default export<br>functions/methods (22): L9 function sanitizeSlug(slug: string); L20 async function getDbConnection(); L43 function getPropertyTypeSlug(propertyType: string); L48 callback (inline callback)(t); L55 async function getProperties(); L75 async function getBlogs(); L95 async function getDevelopers(); L115 async function getLocations(); L135 async function getNews(); L155 async function sitemap(); L249 callback (inline callback)(prop: any); L250 callback (inline callback)(prop: any); L262 callback (inline callback)(blog: any); L263 callback (inline callback)(blog: any); L272 callback (inline callback)(dev: any); L273 callback (inline callback)(dev: any); L282 callback (inline callback)(loc: any); L283 callback (inline callback)(loc: any); L292 callback (inline callback)(item: any); L293 callback (inline callback)(item: any); L300 callback (inline callback)(state); L307 callback (inline callback)(policy) |
| `app/state-land-portals/page.tsx` | TSX / React · 1,313 bytes · 26 lines | Next.js App Router page and route implementation<br>imports: next, @/components/sections/state-portal-finder<br>exports: metadata, default export<br>functions/methods (1): L11 function StateLandPortalsPage() |
| `app/subscription/page.tsx` | TSX / React · 14,828 bytes · 296 lines | Next.js App Router page and route implementation<br>imports: next, lucide-react, @/components/layout/header, @/components/layout/footer<br>exports: metadata, default export<br>functions/methods (5): L11 function SubscriptionPage(); L114 callback (inline callback)(plan); L149 callback (inline callback)(feature); L234 callback (inline callback)(testimonial); L237 callback (inline callback)(_, i) |
| `app/sunteck-beach-residences/page.tsx` | TSX / React · 41,235 bytes · 556 lines | Next.js App Router page and route implementation<br>imports: react, next/script, @/components/layout/header, @/components/layout/footer, lucide-react<br>exports: default export<br>functions/methods (11): L13 function SunteckBeachResidencesPage(); L20 callback scrollSlider(ref: React.RefObject<HTMLDivElement>, direction: "left" \| "right"); L28 async callback handleEOISubmit(e: FormEvent<HTMLFormElement>); L77 callback closeModal(); L77 callback (inline callback)(prev); L329 callback (inline callback)(); L332 callback (inline callback)(); L346 callback (inline callback)(slide, i); L368 callback (inline callback)(); L371 callback (inline callback)(); L389 callback (inline callback)(slide, i) |
| `app/terms-and-conditions/page.tsx` | TSX / React · 12,748 bytes · 227 lines | Next.js App Router page and route implementation<br>imports: next<br>exports: metadata, default export<br>functions/methods (1): L11 function TermsPage() |
| `app/test-page.tsx` | TSX / React · 331 bytes · 10 lines | Project configuration, source, or static asset<br>exports: default export<br>functions/methods (1): L1 function TestPage() |
| `app/tools/emi-calculator/page.tsx` | TSX / React · 14,389 bytes · 300 lines | Next.js App Router page and route implementation<br>imports: react, next, @/components/layout/header, @/components/layout/footer, @/components/ui/button, @/components/ui/card, lucide-react<br>exports: default export<br>functions/methods (8): L11 function EMICalculatorPage(); L17 callback (inline callback)(); L44 callback formatCurrency(amount: number); L101 callback (inline callback)(e); L127 callback (inline callback)(e); L149 callback (inline callback)(); L159 callback (inline callback)(); L177 callback (inline callback)(e) |
| `app/tools/qr-generator/page.tsx` | TSX / React · 11,261 bytes · 267 lines | Next.js App Router page and route implementation<br>imports: react, @/components/layout/header, @/components/layout/footer, @/components/ui/button, @/components/ui/card, lucide-react<br>exports: default export<br>functions/methods (14): L10 function QRGeneratorPage(); L24 callback getQRValue(); L35 callback generateQR(); L44 async callback handleDownload(); L63 async callback handleCopy(); L73 callback (inline callback)(); L78 callback (inline callback)(); L113 callback (inline callback)(type); L116 callback (inline callback)(); L136 callback (inline callback)(t); L141 callback (inline callback)(e); L145 callback (inline callback)(t); L153 callback (inline callback)(e); L157 callback (inline callback)(t) |
| `assets/fonts/Manrope-Bold.ttf` | TrueType font · 97,520 bytes | Project configuration, source, or static asset |
| `assets/fonts/Manrope-Regular.ttf` | TrueType font · 97,500 bytes | Project configuration, source, or static asset |
| `assets/fonts/Manrope-SemiBold.ttf` | TrueType font · 97,616 bytes | Project configuration, source, or static asset |
| `assets/fonts/PlayfairDisplay-Bold.ttf` | TrueType font · 194,928 bytes | Project configuration, source, or static asset |
| `assets/fonts/PlayfairDisplay-Regular.ttf` | TrueType font · 194,556 bytes | Project configuration, source, or static asset |
| `assets/fonts/PlayfairDisplay-SemiBold.ttf` | TrueType font · 195,004 bytes | Project configuration, source, or static asset |
| `components.json` | JSON data/config · 427 bytes · 21 lines | Project/tool configuration or structured data |
| `components/account/delete-account-section.tsx` | TSX / React · 4,776 bytes · 131 lines | Reusable UI or feature component<br>imports: react, next/navigation, lucide-react, @/lib/notify, @/components/ui/button, @/components/ui/input, @/components/ui/label, @/components/ui/alert-dialog<br>exports: default export<br>functions/methods (6): L31 function DeleteAccountSection(); L37 async callback handleDelete(); L58 callback (inline callback)(); L84 callback (inline callback)(v); L107 callback (inline callback)(e); L116 callback (inline callback)(e) |
| `components/account/profile-image-upload.tsx` | TSX / React · 4,244 bytes · 123 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/user-avatar<br>exports: default export<br>functions/methods (6): L23 function ProfileImageUpload({ name, value, onChange, disabled }: ProfileImageUploadProps); L28 async callback handleFile(file: File); L61 callback onInputChange(e: React.ChangeEvent<HTMLInputElement>); L78 callback (inline callback)(); L91 callback (inline callback)(); L100 callback (inline callback)() |
| `components/account/profile-phone-field.tsx` | TSX / React · 6,094 bytes · 181 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button, @/components/auth/phone-number-field, @/components/auth/otp-code-field, @/components/auth/use-otp-challenge, @/components/auth/msg91-captcha, @/lib/phone<br>exports: ProfilePhoneField<br>functions/methods (14): L21 function ProfilePhoneField({ currentPhone, verified = false, onChanged }: ProfilePhoneFieldProps); L32 callback close(); L40 async callback sendCode(); L51 async callback verify(value = code); L63 callback (inline callback)(); L77 callback submit(); L83 callback handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>); L104 callback (inline callback)(); L122 callback (inline callback)(value); L126 callback (inline callback)(value); L133 callback (inline callback)(); L134 callback (inline callback)(); L145 callback (inline callback)(value); L163 callback (inline callback)() |
| `components/admin/admin-nav.tsx` | TSX / React · 3,797 bytes · 117 lines | Reusable UI or feature component<br>imports: next/link, next/navigation, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (5): L27 function AdminNav(); L31 async callback handleLogout(); L36 callback isActive(href: string); L80 callback (inline callback)(section); L84 callback (inline callback)(item) |
| `components/admin/agent-detail-page.tsx` | TSX / React · 21,714 bytes · 335 lines | Reusable UI or feature component<br>imports: react, next/link, swr, lucide-react, @/lib/notify, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/field, @/components/ui/input, @/components/ui/select, @/components/ui/textarea<br>exports: default export<br>functions/methods (20): L29 async callback fetcher(url: string); L36 function dateLabel(value?: string \| null); L42 function statusVariant(status?: string); L48 function AgentDetailPage({ agentId }: { agentId: string }); L61 async callback submit(url: string, body: Record<string, unknown>, success: string); L78 async callback saveAccount(); L103 callback (inline callback)(item); L131 callback (inline callback)([label, value]); L156 callback (inline callback)(event); L186 async callback (inline callback)(event); L197 callback (inline callback)(plan); L202 callback (inline callback)(event); L206 callback (inline callback)(event); L210 callback (inline callback)(event); L222 async callback (inline callback)(event); L267 async callback (inline callback)(event); L281 async callback (inline callback)(event); L297 async callback (inline callback)(event); L321 function HistoryCard({ title, icon, rows, empty }: { title: string; icon: ReactNode; rows: Array<Record<string, any>>; empty: string }); L326 callback (inline callback)(row, index) |
| `components/admin/agent-management-page.tsx` | TSX / React · 8,978 bytes · 161 lines | Reusable UI or feature component<br>imports: next/link, swr, react, lucide-react, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/field, @/components/ui/input, @/components/ui/select, @/components/admin/agent-subscription-analytics<br>exports: default export<br>functions/methods (14): L27 async callback fetcher(url: string); L34 function statusVariant(status: string); L40 function AgentManagementPage(); L46 callback (inline callback)(); L62 callback (inline callback)(); L79 callback (inline callback)(event); L87 callback (inline callback)(value); L99 callback (inline callback)(value); L117 callback (inline callback)(item); L125 callback (inline callback)(row); L152 callback (inline callback)(); L152 callback (inline callback)(value); L153 callback (inline callback)(); L153 callback (inline callback)(value) |
| `components/admin/agent-subscription-analytics.tsx` | TSX / React · 5,497 bytes · 103 lines | Reusable UI or feature component<br>imports: react, swr, lucide-react, @/components/ui/badge, @/components/ui/card, @/components/ui/field, @/components/ui/input, @/components/ui/select<br>exports: default export<br>functions/methods (8): L20 async callback fetcher(url: string); L29 function AgentSubscriptionAnalytics(); L33 callback (inline callback)(); L67 callback (inline callback)([code, label]); L73 callback (inline callback)(event); L77 callback (inline callback)(event); L84 callback (inline callback)({ label, value, icon: Icon }); L96 callback (inline callback)([code, count]) |
| `components/admin/blog-post-form.tsx` | TSX / React · 41,975 bytes · 1,053 lines | Reusable UI or feature component<br>imports: react, next/navigation, @/components/ui/button, @/components/ui/input, @/components/ui/textarea, @/components/ui/card, @/components/ui/tabs, @/components/blog/rich-text-editor, @/components/blog/table-of-contents, lucide-react<br>exports: default export<br>functions/methods (89): L42 function BlogPostForm({ initialData }: BlogPostFormProps); L48 callback getInitialCategories(); L55 callback getInitialTags(); L58 callback (inline callback)(t: string); L62 callback getInitialKeywords(); L64 callback (inline callback)(k: string); L109 callback (inline callback)(); L110 async callback fetchCategories(); L124 async callback fetchTags(); L138 async callback fetchKeywords(); L157 callback handleChange(e: React.ChangeEvent<HTMLInputElement \| HTMLTextAreaElement \| HTMLSelectElement>); L159 callback (inline callback)(prev); L167 async callback handleImageUpload(e: React.ChangeEvent<HTMLInputElement>, fieldName: string); L171 callback (inline callback)(prev); L185 callback (inline callback)(); L190 callback (inline callback)(prev); L194 callback (inline callback)(prev); L200 callback toggleCategory(categoryName: string); L201 callback (inline callback)(prev); L204 callback (inline callback)(c); L210 callback removeCategory(categoryName: string); L211 callback (inline callback)(prev); L213 callback (inline callback)(c); L217 async callback addNewCategory(); L238 callback (inline callback)(prev); L239 callback (inline callback)(prev); L252 callback toggleTag(tagName: string); L253 callback (inline callback)(prev); L256 callback (inline callback)(t); L262 callback removeTag(tagName: string); L263 callback (inline callback)(prev); L265 callback (inline callback)(t); L269 callback addNewTag(); L275 callback (inline callback)(prev); L280 callback (inline callback)(prev); L289 callback toggleKeyword(keyword: string); L290 callback (inline callback)(prev); L293 callback (inline callback)(k); L299 callback removeKeyword(keyword: string); L300 callback (inline callback)(prev); L302 callback (inline callback)(k); L306 callback addNewKeyword(); L312 callback (inline callback)(prev); L317 callback (inline callback)(prev); L325 async callback handleSubmit(e: React.FormEvent, publishStatus: boolean = true); L358 callback (inline callback)(prev); L361 callback (inline callback)(); L426 callback (inline callback)(); L431 callback (inline callback)(cat); L439 callback (inline callback)(e); L462 callback (inline callback)(e); L463 callback (inline callback)(e); L464 callback (inline callback)(e); L475 callback (inline callback)(e); L498 callback (inline callback)(cat); L502 callback (inline callback)(e); L524 callback (inline callback)(e); L548 callback (inline callback)(); L553 callback (inline callback)(tag); L561 callback (inline callback)(e); L584 callback (inline callback)(e); L585 callback (inline callback)(e); L586 callback (inline callback)(e); L597 callback (inline callback)(e); L620 callback (inline callback)(tag); L624 callback (inline callback)(e); L646 callback (inline callback)(e); L688 callback (inline callback)(e); L699 callback (inline callback)(); L699 callback (inline callback)(prev); L724 callback (inline callback)(e); L735 callback (inline callback)(); L735 callback (inline callback)(prev); L768 callback (inline callback)(content); L768 callback (inline callback)(prev); L844 callback (inline callback)(); L849 callback (inline callback)(keyword); L857 callback (inline callback)(e); L880 callback (inline callback)(e); L881 callback (inline callback)(e); L882 callback (inline callback)(e); L893 callback (inline callback)(e); L916 callback (inline callback)(keyword); L920 callback (inline callback)(e); L942 callback (inline callback)(e); L999 callback (inline callback)(e); L1010 callback (inline callback)(); L1010 callback (inline callback)(prev); L1046 callback (inline callback)(e) |
| `components/admin/blog-posts-list.tsx` | TSX / React · 11,043 bytes · 285 lines | Reusable UI or feature component<br>imports: react, next/link, next/image, @/components/ui/button, @/components/ui/table, lucide-react, @/components/ui/input<br>exports: default export<br>functions/methods (14): L25 function BlogPostsList(); L33 async callback (inline callback)(); L42 callback (inline callback)(); L57 callback (inline callback)(); L61 callback (inline callback)(); L66 callback (inline callback)(post); L77 async callback handleDelete(id: string); L93 callback (inline callback)(prev); L93 callback (inline callback)(post); L94 callback (inline callback)(prev); L94 callback (inline callback)(post); L132 callback (inline callback)(e); L189 callback (inline callback)(post); L262 callback (inline callback)() |
| `components/admin/buyer-messages-client.tsx` | TSX / React · 17,960 bytes · 536 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button, @/components/ui/input, @/components/ui/textarea, @/components/ui/select, @/lib/utils<br>exports: default export<br>functions/methods (34): L86 function formatDate(d: string); L94 function formatTime(d: string); L100 function StatRow({ stats }: { stats: Stats }); L108 callback (inline callback)(s); L120 function AdminThreadPanel({ thread, onUpdate, }: { thread: Thread onUpdate: (updated: Thread) => void }); L133 callback (inline callback)(); L137 async callback patch(payload: { reply?: string; status?: string }); L148 async callback handleSend(); L163 async callback handleClose(); L176 async callback handleReopen(); L189 callback handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>); L260 callback (inline callback)(msg); L293 callback (inline callback)(e); L321 function AdminBuyerMessagesClient(); L332 async callback fetchThreads(pageNum = 1, status = "all", q = ""); L348 callback (inline callback)(t); L358 callback (inline callback)(); L364 callback (inline callback)(); L365 callback (inline callback)(); L366 callback (inline callback)(); L370 callback handleUpdate(updated: Thread); L371 callback (inline callback)(prev); L371 callback (inline callback)(t); L387 callback (inline callback)(e); L391 callback (inline callback)(v); L403 callback (inline callback)(); L416 callback (inline callback)(); L440 callback (inline callback)(t); L446 callback (inline callback)(); L488 callback (inline callback)(); L488 callback (inline callback)(p); L499 callback (inline callback)(); L499 callback (inline callback)(p); L512 callback (inline callback)() |
| `components/admin/contacts-list.tsx` | TSX / React · 2,376 bytes · 74 lines | Reusable UI or feature component<br>imports: react, @/components/ui/table<br>exports: default export<br>functions/methods (4): L16 function ContactsList(); L20 callback (inline callback)(); L21 async callback fetchContacts(); L59 callback (inline callback)(contact) |
| `components/admin/help-articles-page.tsx` | TSX / React · 13,317 bytes · 284 lines | Reusable UI or feature component<br>imports: react, swr, lucide-react, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/checkbox, @/components/ui/dialog, @/components/ui/input, @/components/ui/label, @/components/ui/switch, @/components/ui/textarea, … (14 total)<br>exports: default export<br>functions/methods (43): L35 async callback fetcher(url: string); L37 callback (inline callback)(); L42 callback faqsToText(faqs: HelpFaq[]); L42 callback (inline callback)(faq); L44 function textToFaqs(text: string); L47 callback (inline callback)(block); L49 callback (inline callback)(block); L53 callback (inline callback)(faq); L56 callback toForm(article: HelpArticle); L69 function HelpArticlesPage(); L77 callback (inline callback)(); L77 callback (inline callback)(article); L81 async callback request(method: "POST" \| "PATCH" \| "DELETE", body?: unknown, query = ""); L87 callback (inline callback)(); L92 callback payloadFrom(state: FormState, published = state.published); L97 callback (inline callback)(line); L99 callback (inline callback)(slug); L104 async callback save(); L121 async callback togglePublished(article: HelpArticle); L133 async callback removeOrReset(article: HelpArticle); L148 callback toggleRole(role: HelpRole, checked: boolean); L149 callback (inline callback)(current); L149 callback (inline callback)(item); L158 callback (inline callback)(); L165 callback (inline callback)(role); L166 callback (inline callback)(); L181 callback (inline callback)(article); L187 callback (inline callback)(role); L198 callback (inline callback)(); L203 callback (inline callback)(); L207 callback (inline callback)(); L218 callback (inline callback)(open); L228 callback (inline callback)(event); L232 callback (inline callback)(event); L237 callback (inline callback)(event); L241 callback (inline callback)(event); L247 callback (inline callback)(role); L249 callback (inline callback)(checked); L257 callback (inline callback)(event); L261 callback (inline callback)(event); L265 callback (inline callback)(event); L268 callback (inline callback)(checked); L274 callback (inline callback)() |
| `components/admin/import-export-dialog.tsx` | TSX / React · 17,034 bytes · 437 lines | Reusable UI or feature component<br>imports: react, @/components/ui/button, @/components/ui/card, lucide-react<br>exports: ImportExportDialog<br>functions/methods (17): L39 function ImportExportDialog({ entityType, onImportSuccess, }: { entityType: string; onImportSuccess?: () => void }); L51 async callback handleFileSelect(e: React.ChangeEvent<HTMLInputElement>); L79 async callback handleImport(); L111 callback handleCloseAll(); L120 async callback handleExport(format: "csv" \| "xlsx"); L136 async callback handleDownloadSample(format: "csv" \| "xlsx"); L152 callback getConfigTypeLabel(type: string); L166 callback (inline callback)(); L170 callback (inline callback)(); L174 callback (inline callback)(); L210 callback (inline callback)(); L219 callback (inline callback)(); L288 callback (inline callback)([field, accuracy]); L318 callback (inline callback)(error, idx); L378 callback (inline callback)([type, names]); L384 callback (inline callback)(name); L411 callback (inline callback)(error, idx) |
| `components/admin/invoice-management-page.tsx` | TSX / React · 10,869 bytes · 222 lines | Reusable UI or feature component<br>imports: react, swr, lucide-react, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/input, @/components/ui/label, @/components/ui/textarea, @/lib/notify, @/components/help/help-link<br>exports: default export<br>functions/methods (25): L44 async callback fetcher(url: string); L46 callback (inline callback)(); L51 callback rupees(paise: number); L54 function InvoiceManagementPage(); L63 callback (inline callback)(); L67 callback update(key: K, value: CompanyProfile[K]); L68 callback (inline callback)(current); L70 async function save(event: FormEvent); L81 callback (inline callback)(); L121 callback (inline callback)(value); L122 callback (inline callback)(value); L129 callback (inline callback)(event); L134 callback (inline callback)(value); L135 callback (inline callback)(value); L136 callback (inline callback)(value); L137 callback (inline callback)(value); L138 callback (inline callback)(value); L139 callback (inline callback)(value); L140 callback (inline callback)(value); L151 callback (inline callback)(event); L156 callback (inline callback)(event); L175 callback (inline callback)(event); L180 callback (inline callback)(invoice); L207 function Field({ id, label, value, onChange, type = "text", ...rest }: { id: string label: string value: string onChange: (value: string) => void type?: string inputMode…; L219 callback (inline callback)(event) |
| `components/admin/leads-list.tsx` | TSX / React · 29,462 bytes · 757 lines | Reusable UI or feature component<br>imports: react, @/components/ui/table, @/components/ui/button, @/components/ui/input, @/components/ui/select, @/components/ui/dialog, @/components/ui/textarea, @/components/ui/badge, lucide-react, @/components/ui/dropdown-menu, @/lib/models<br>exports: default export<br>functions/methods (32): L93 function AdminLeadsList(); L118 async callback (inline callback)(); L145 async callback (inline callback)(); L150 callback (inline callback)(u: Associate & { user_type: string }); L157 callback (inline callback)(); L162 async callback handleStatusChange(leadId: string, newStatus: LeadStatus); L178 async callback handlePriorityChange(leadId: string, newPriority: LeadPriority); L194 async callback handleAssignLead(); L218 async callback handleAddNote(); L245 async callback handleDeleteLead(leadId: string); L261 callback formatDate(date: string \| Date); L269 callback formatTime(date: string \| Date); L320 callback (inline callback)(e); L328 callback (inline callback)(v); L342 callback (inline callback)(v); L358 callback (inline callback)(); L366 callback (inline callback)(); L393 callback (inline callback)(lead); L432 callback (inline callback)(v); L449 callback (inline callback)(v); L479 callback (inline callback)(); L491 callback (inline callback)(); L506 callback (inline callback)(); L536 callback (inline callback)(); L562 callback (inline callback)(); L562 callback (inline callback)(p); L573 callback (inline callback)(); L573 callback (inline callback)(p); L608 callback (inline callback)(associate); L617 callback (inline callback)(); L639 callback (inline callback)(note, i); L657 callback (inline callback)(e) |
| `components/admin/listing-verification-panel.tsx` | TSX / React · 3,612 bytes · 92 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button, @/components/ui/textarea, @/lib/land-records<br>exports: default export<br>functions/methods (6): L14 function ListingVerificationPanel({ property }: { property: any }); L25 async callback save(); L34 callback (inline callback)(); L58 callback (inline callback)(event); L61 callback (inline callback)(value); L70 callback (inline callback)(event) |
| `components/admin/payment-management-page.tsx` | TSX / React · 7,772 bytes · 130 lines | Reusable UI or feature component<br>imports: react, swr, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/input<br>exports: default export<br>functions/methods (15): L28 async callback fetcher(url: string); L35 function dateLabel(value: string \| null); L41 function statusVariant(status: string); L47 function PaymentManagementPage(); L53 callback (inline callback)(); L63 function resetPage(callback: (value: string) => void, value: string); L82 callback (inline callback)(event); L87 callback (inline callback)(event); L92 callback (inline callback)(event); L95 callback (inline callback)(event); L106 callback (inline callback)(payment); L121 callback (inline callback)(); L121 callback (inline callback)(current); L123 callback (inline callback)(); L123 callback (inline callback)(current) |
| `components/admin/property-filters.tsx` | TSX / React · 15,393 bytes · 393 lines | Reusable UI or feature component<br>imports: react, @/components/ui/button, @/components/ui/input, @/components/ui/select, lucide-react, @/lib/utils<br>exports: PropertyFiltersProps, PropertyFilters<br>functions/methods (28): L66 function PropertyFilters({ onChange, initial = {} }: PropertyFiltersProps); L73 callback (inline callback)([key, value]); L76 callback (inline callback)(name: string, value: string); L85 callback handleInputChange(e: React.ChangeEvent<HTMLInputElement>); L89 callback clearFilters(); L94 callback clearSingleFilter(key: string); L119 callback (inline callback)(); L120 callback (inline callback)(); L124 callback (inline callback)(); L136 callback (inline callback)(value); L144 callback (inline callback)(type); L154 callback (inline callback)(value); L162 callback (inline callback)(status); L177 callback (inline callback)(); L213 callback (inline callback)(value); L220 callback (inline callback)(type); L237 callback (inline callback)(value); L244 callback (inline callback)(option); L294 callback (inline callback)(value); L297 callback (inline callback)(); L305 callback (inline callback)(range); L361 callback (inline callback)([, value]); L361 callback (inline callback)([key, value]); L363 callback (inline callback)(t); L364 callback (inline callback)(s); L365 callback (inline callback)(l); L366 callback (inline callback)(o); L373 callback (inline callback)() |
| `components/admin/property-review-card.tsx` | TSX / React · 12,952 bytes · 320 lines | Reusable UI or feature component<br>imports: react, next/link, lucide-react, @/components/ui/button, @/components/ui/textarea, @/components/ui/dialog, @/lib/models, @/lib/land-records, @/components/admin/listing-verification-panel, @/lib/utils<br>exports: default export<br>functions/methods (14): L36 function LandRecordsSummary({ landRecords }: { landRecords?: Partial<LandRecords> \| null }); L44 callback (inline callback)(item); L46 callback (inline callback)([, value]); L52 callback (inline callback)([label, value]); L62 function PropertyReviewCard({ property, onReviewed, }: { property: any onReviewed: (id: string, status: "approved" \| "rejected") => void }); L75 callback (inline callback)(d); L78 async callback submitReview(action: "approve" \| "reject", notes?: string); L208 callback (inline callback)(d); L252 callback (inline callback)(); L261 callback (inline callback)(); L276 callback (inline callback)(); L298 callback (inline callback)(e); L304 callback (inline callback)(); L309 callback (inline callback)() |
| `components/admin/quotes-list.tsx` | TSX / React · 2,937 bytes · 89 lines | Reusable UI or feature component<br>imports: react, @/components/ui/table<br>exports: default export<br>functions/methods (4): L17 function QuotesList(); L21 callback (inline callback)(); L22 async callback fetchQuotes(); L61 callback (inline callback)(quote) |
| `components/admin/section-property-editor.tsx` | TSX / React · 15,483 bytes · 419 lines | Reusable UI or feature component<br>imports: @/components/ui/button, @/components/ui/input, react, lucide-react, @/lib/utils, @/hooks/use-toast<br>exports: default export<br>functions/methods (16): L34 function SectionPropertyEditor({ sectionId }: Props); L43 callback (inline callback)(); L44 async callback loadData(); L104 async callback removeProperty(propertyId: string); L117 callback (inline callback)(p); L143 async callback addProperty(propertyId: string); L237 callback (inline callback)(p); L239 callback (inline callback)(p); L279 callback (inline callback)(prop, index); L295 callback (inline callback)(e); L309 callback (inline callback)(); L339 callback (inline callback)(e); L353 callback (inline callback)(); L361 callback (inline callback)(prop); L379 callback (inline callback)(e); L393 callback (inline callback)() |
| `components/admin/showcase-internal-note-form.tsx` | TSX / React · 1,596 bytes · 30 lines | Reusable UI or feature component<br>imports: react, next/navigation, @/lib/notify, @/components/ui/button, @/components/ui/textarea<br>exports: default export<br>functions/methods (4): L9 function ShowcaseInternalNoteForm({ showcaseId }: { showcaseId: string }); L13 async callback addNote(); L29 callback (inline callback)(event); L29 callback (inline callback)() |
| `components/admin/showcase-management-page.tsx` | TSX / React · 18,361 bytes · 94 lines | Reusable UI or feature component<br>imports: swr, react, next/image, lucide-react, @/lib/notify, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/checkbox, @/components/ui/field, @/components/ui/input<br>exports: default export<br>functions/methods (44): L17 async callback fetcher(url: string); L18 callback statusVariant(status: string); L20 function ShowcaseManagementPage(); L35 callback (inline callback)(); L45 callback toggleStatus(value: string, checked: boolean); L45 callback (inline callback)(current); L45 callback (inline callback)(item); L46 async callback act(payload: Record<string, unknown>, promptText = "Add an audit reason for this action:"); L59 callback creditAction(record: any, action: "grant" \| "deduct"); L66 callback perform(record: ShowcaseRecord, action: string); L73 callback (inline callback)(); L75 callback (inline callback)([label, value]); L76 callback (inline callback)(event); L76 callback (inline callback)(checked); L78 callback (inline callback)(event); L79 callback (inline callback)(item); L79 callback (inline callback)(checked); L80 callback (inline callback)(checked); L81 callback (inline callback)(checked); L82 callback (inline callback)(checked); L84 callback (inline callback)(); L86 callback (inline callback)(event); L86 callback (inline callback)(event); L86 callback (inline callback)(event); L86 callback (inline callback)(item); L87 callback (inline callback)(record); L87 callback (inline callback)([source, count]); L87 callback (inline callback)(ref); L88 callback (inline callback)(); L88 callback (inline callback)(); L88 callback (inline callback)(); L88 callback (inline callback)(); L88 callback (inline callback)(); L88 callback (inline callback)(); L88 callback (inline callback)(); L88 callback (inline callback)(); L89 callback (inline callback)(); L89 callback (inline callback)(value); L89 callback (inline callback)(); L89 callback (inline callback)(value); L91 callback (inline callback)(associate); L91 callback (inline callback)(); L91 callback (inline callback)(); L92 callback (inline callback)(transaction) |
| `components/admin/subscription-plan-management-page.tsx` | TSX / React · 25,105 bytes · 420 lines | Reusable UI or feature component<br>imports: react, swr, lucide-react, @/lib/notify, @/components/ui/badge, @/components/ui/button, @/components/ui/checkbox, @/components/ui/card, @/components/ui/dialog, @/components/ui/input, @/components/ui/field, @/components/ui/select, … (14 total)<br>exports: default export<br>functions/methods (46): L50 callback planLabel(code: string); L52 async callback fetcher(url: string); L59 callback blankForm(); L85 function formatPrice(plan: Plan); L91 function formatShowcaseAllowance(plan: Plan); L98 function SubscriptionPlanManagementPage(); L105 callback (inline callback)(code); L105 callback (inline callback)(plan); L107 callback startCreate(); L120 callback startEdit(plan: Plan); L148 callback updateField(key: K, value: PlanForm[K]); L149 callback (inline callback)(current); L152 async callback initializeDefaults(); L167 async callback savePlan(event: React.FormEvent<HTMLFormElement>); L184 callback (inline callback)(benefit); L203 async callback togglePlan(plan: Plan); L226 callback (inline callback)(); L233 callback (inline callback)(item); L236 callback (inline callback)(plan); L263 callback (inline callback)(benefit); L267 callback (inline callback)(); L268 callback (inline callback)(); L297 callback (inline callback)(value); L297 callback (inline callback)(current); L308 callback (inline callback)(code); L314 callback (inline callback)(event); L319 callback (inline callback)(event); L324 callback (inline callback)(value); L333 callback (inline callback)(event); L337 callback (inline callback)(event); L341 callback (inline callback)(event); L347 callback (inline callback)(checked); L352 callback (inline callback)(event); L356 callback (inline callback)(event); L360 callback (inline callback)(event); L366 callback (inline callback)(checked); L366 callback (inline callback)(current); L370 callback (inline callback)(checked); L375 callback (inline callback)(event); L380 callback (inline callback)(event); L385 callback (inline callback)(value); L392 callback (inline callback)(event); L398 callback (inline callback)(checked); L402 callback (inline callback)(checked); L406 callback (inline callback)(checked); L411 callback (inline callback)() |
| `components/admin/wordpress-blog-editor.tsx` | TSX / React · 98,231 bytes · 2,505 lines | Reusable UI or feature component<br>imports: react, next/navigation, @/components/ui/button, @/components/ui/input, @/components/ui/textarea, @/lib/utils, @/lib/i18n/google-api, @/lib/slug, @/components/blog/block-editor, @tiptap/core, lucide-react<br>exports: default export<br>functions/methods (160): L105 function CollapsiblePanel({ title, icon: Icon, children, defaultOpen = false }: { title: string icon: React.ElementType children: React.ReactNode defaultOpen?: boolean }); L122 callback (inline callback)(); L145 function SEOScore({ score, label }: { score: number; label: string }); L146 callback getScoreColor(s: number); L166 function GooglePreview({ title, slug, description, siteUrl = "land2land.com" }: { title: string slug: string description: string siteUrl?: string }); L196 function extractExcerptFromContent(htmlContent: string, maxLength = 200); L211 callback (inline callback)(p); L219 function generateBlogSchema({ title, content, author, slug, cover_image, categories, tags, faqs, datePublished, dateModified, siteUrl = "https://land2land.com" }: { titl…; L253 callback (inline callback)(w); L297 callback (inline callback)(faq); L302 callback (inline callback)(faq); L353 function SchemaPreviewModal({ isOpen, onClose, schemas }: { isOpen: boolean onClose: () => void schemas: object[] }); L368 async callback handleCopy(); L372 callback (inline callback)(); L412 callback (inline callback)(schema, index); L441 function FAQSection({ faqs, onAddFaq, onUpdateFaq, onRemoveFaq }: { faqs: FAQItem[] onAddFaq: () => void onUpdateFaq: (id: string, field: "question" \| "answer", value: s…; L482 callback (inline callback)(faq, index); L499 callback (inline callback)(e); L510 callback (inline callback)(e); L520 callback (inline callback)(); L544 function BlockSettingsPanel({ blockType, blockPos, onClose, editor }: { blockType: string \| null blockPos: number \| null onClose: () => void editor: Editor \| null }); L561 callback getBlockIcon(); L579 callback handleImagePercentSize(percent: string); L604 callback handleImagePixelSize(px: number); L629 callback handleCustomSize(); L658 callback handleAltTextChange(value: string); L706 callback (inline callback)(); L713 callback (inline callback)(); L720 callback (inline callback)(); L740 callback (inline callback)(size); L744 callback (inline callback)(); L757 callback (inline callback)(px); L761 callback (inline callback)(); L778 callback (inline callback)(e); L785 callback (inline callback)(e); L807 callback (inline callback)(e); L822 callback (inline callback)(color); L826 callback (inline callback)(); L839 callback (inline callback)(); L850 callback (inline callback)(color); L854 callback (inline callback)(); L895 function WordPressBlogEditor({ initialData }: WordPressBlogEditorProps); L912 callback getInitialCategories(); L932 callback (inline callback)(t); L933 callback (inline callback)(k); L960 callback (inline callback)(title: string); L963 callback (inline callback)(text: string, formatted: string); L966 callback (inline callback)(prev); L968 async callback (inline callback)(); L970 callback (inline callback)(prev); L974 callback (inline callback)(); L974 callback (inline callback)(); L978 callback updateSlugManually(raw: string); L983 callback (inline callback)(prev); L999 callback (inline callback)(); L1027 callback (inline callback)(); L1032 callback (inline callback)(t); L1038 callback (inline callback)(k); L1045 callback (inline callback)(); L1046 async callback fetchCategories(); L1063 callback (inline callback)(); L1068 async callback (inline callback)(); L1099 callback (inline callback)(); L1104 callback handleChange(e: React.ChangeEvent<HTMLInputElement \| HTMLTextAreaElement>); L1109 callback (inline callback)(prev); L1119 async callback handleImageUpload(e: React.ChangeEvent<HTMLInputElement>, fieldName: string); L1123 callback (inline callback)(prev); L1137 callback (inline callback)(); L1142 callback (inline callback)(prev); L1146 callback (inline callback)(prev); L1151 callback toggleCategory(categoryName: string); L1152 callback (inline callback)(prev); L1155 callback (inline callback)(c); L1161 async callback addNewCategory(); L1172 callback (inline callback)(prev); L1173 callback (inline callback)(prev); L1187 callback toggleTag(tagName: string); L1188 callback (inline callback)(prev); L1191 callback (inline callback)(t); L1198 callback addNewTag(); L1203 callback (inline callback)(prev); L1208 callback (inline callback)(prev); L1215 callback toggleKeyword(keywordName: string); L1216 callback (inline callback)(prev); L1219 callback (inline callback)(k); L1226 callback addNewKeyword(); L1231 callback (inline callback)(prev); L1236 callback (inline callback)(prev); L1242 async callback handleSubmit(publishStatus: boolean = true); L1262 callback (inline callback)(prev); L1301 callback (inline callback)(prev); L1303 callback (inline callback)(); L1314 callback handlePreview(); L1321 callback handleAddFaq(); L1327 callback (inline callback)(prev); L1333 callback handleUpdateFaq(id: string, field: "question" \| "answer", value: string); L1334 callback (inline callback)(prev); L1336 callback (inline callback)(faq); L1342 callback handleRemoveFaq(id: string); L1343 callback (inline callback)(prev); L1345 callback (inline callback)(faq); L1372 callback (inline callback)(); L1402 callback (inline callback)(); L1425 callback (inline callback)(); L1443 callback (inline callback)(); L1505 callback (inline callback)(content); L1505 callback (inline callback)(prev); L1507 callback (inline callback)(blockType, blockPos); L1514 callback (inline callback)(editor); L1537 callback (inline callback)(); L1552 callback (inline callback)(); L1570 callback (inline callback)(); L1593 callback (inline callback)(); L1638 callback (inline callback)(e); L1640 callback (inline callback)(e); L1663 callback (inline callback)(cat); L1671 callback (inline callback)(); L1693 callback (inline callback)(cat); L1697 callback (inline callback)(); L1719 callback (inline callback)(e); L1721 callback (inline callback)(e); L1744 callback (inline callback)(tag); L1752 callback (inline callback)(); L1766 callback (inline callback)(tag); L1770 callback (inline callback)(); L1801 callback (inline callback)(); L1801 callback (inline callback)(prev); L1811 callback (inline callback)(e); L1844 callback (inline callback)(); L1844 callback (inline callback)(prev); L1854 callback (inline callback)(e); L1900 callback (inline callback)(e); L1901 callback (inline callback)(e); L1912 callback (inline callback)(prev); L1914 callback (inline callback)(); L1920 callback (inline callback)(e); L1932 callback (inline callback)(); L1955 callback (inline callback)(); L2018 callback (inline callback)(schema, idx); L2031 callback (inline callback)(); L2112 callback (inline callback)(e); L2114 callback (inline callback)(e); L2137 callback (inline callback)(keyword); L2145 callback (inline callback)(); L2159 callback (inline callback)(keyword); L2163 callback (inline callback)(); L2211 callback (inline callback)(e); L2222 callback (inline callback)(); L2222 callback (inline callback)(prev); L2261 callback (inline callback)(item, idx); L2287 callback (inline callback)(); L2306 callback (inline callback)(h); L2307 callback (inline callback)(h); L2308 callback (inline callback)(h); L2317 callback (inline callback)(heading, idx); L2352 callback (inline callback)(); L2387 callback (inline callback)(img, idx); L2429 callback (inline callback)(); L2440 callback (inline callback)(w); L2500 callback (inline callback)() |
| `components/agent/agent-dashboard-nav.tsx` | TSX / React · 2,137 bytes · 59 lines | Reusable UI or feature component<br>imports: next/link, next/navigation, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (4): L8 function AssociateDashboardNav(); L12 async callback handleLogout(); L17 callback isActive(href: string); L31 callback (inline callback)(item) |
| `components/agent/leads-list.tsx` | TSX / React · 25,154 bytes · 638 lines | Reusable UI or feature component<br>imports: react, @/components/ui/table, @/components/ui/button, @/components/ui/input, @/components/ui/select, @/components/ui/dialog, @/components/ui/textarea, @/components/ui/badge, @/components/ui/card, lucide-react, @/lib/models<br>exports: default export<br>functions/methods (21): L82 function AssociateLeadsList(); L101 async callback (inline callback)(); L127 callback (inline callback)(); L131 async callback handleStatusChange(leadId: string, newStatus: LeadStatus); L150 async callback handleAddNote(); L177 callback formatDate(date: string \| Date); L185 callback formatTime(date: string \| Date); L268 callback (inline callback)(e); L276 callback (inline callback)(v); L290 callback (inline callback)(v); L302 callback (inline callback)(); L332 callback (inline callback)(lead); L369 callback (inline callback)(v); L422 callback (inline callback)(); L434 callback (inline callback)(); L462 callback (inline callback)(); L462 callback (inline callback)(p); L473 callback (inline callback)(); L473 callback (inline callback)(p); L494 callback (inline callback)(note, i); L512 callback (inline callback)(e) |
| `components/agreements/agreement-layout.tsx` | TSX / React · 3,323 bytes · 108 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button<br>exports: AgreementLayout<br>functions/methods (3): L15 function AgreementLayout({ title, effectiveDate, lastUpdated, children, documentId, }: AgreementLayoutProps); L22 callback handlePrint(); L26 callback handleDownload() |
| `components/associate/agent-invoice-list.tsx` | TSX / React · 3,495 bytes · 76 lines | Reusable UI or feature component<br>imports: swr, lucide-react, @/components/ui/badge, @/components/ui/button, @/components/ui/card<br>exports: default export<br>functions/methods (6): L20 async callback fetcher(url: string); L22 callback (inline callback)(); L27 callback rupees(paise: number); L30 callback day(value: string); L35 function AgentInvoiceList(); L52 callback (inline callback)(invoice) |
| `components/associate/agent-subscription-page.tsx` | TSX / React · 21,557 bytes · 361 lines | Reusable UI or feature component<br>imports: next/link, react, swr, lucide-react, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/progress, @/components/associate/agent-invoice-list, @/lib/notify, @/lib/subscription-plan-catalog, @/components/help/help-link<br>exports: default export<br>functions/methods (22): L23 constructor(readonly title: string, description: string); L39 async callback fetcher(url: string); L46 function dateLabel(value?: string \| null); L52 function formatPrice(amount: number \| null, currency = "INR", cycle?: string \| null); L75 function loadRazorpayCheckout(); L77 callback (inline callback)(resolve, reject); L83 callback (inline callback)(); L84 callback (inline callback)(); L89 function AgentSubscriptionPage(); L94 async function startCheckout(planCode: string); L105 callback (inline callback)(); L152 async callback handler(paymentResponse: RazorpayCheckoutResponse); L160 callback (inline callback)(); L185 callback ondismiss(); L196 callback (inline callback)(); L214 callback (inline callback)(item); L289 callback (inline callback)(plan); L302 callback (inline callback)(benefit); L307 callback (inline callback)(); L345 function Metric({ icon, label, value, detail }: { icon: ReactNode; label: string; value: number \| string; detail: string }); L349 function HistoryList({ title, rows, empty }: { title: string; rows: Array<Record<string, any>>; empty: string }); L353 callback (inline callback)(row, index) |
| `components/associate/agent-subscription-summary-card.tsx` | TSX / React · 3,194 bytes · 59 lines | Reusable UI or feature component<br>imports: next/link, swr, lucide-react, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/progress<br>exports: default export<br>functions/methods (2): L16 async callback fetcher(url: string); L23 function AgentSubscriptionSummaryCard() |
| `components/associate/associate-card.tsx` | TSX / React · 5,639 bytes · 142 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/user-avatar, @/lib/utils<br>exports: AssociateCardData, formatMemberSince, AssociateCard<br>functions/methods (3): L18 function formatMemberSince(date: string \| null); L25 function StatTile({ icon, label, value, }: { icon: ReactNode label: string value: number }); L54 function AssociateCard({ associate, footer, className }: AssociateCardProps) |
| `components/associate/associate-dashboard-nav.tsx` | TSX / React · 2,588 bytes · 65 lines | Reusable UI or feature component<br>imports: next/link, next/navigation, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (4): L8 function AssociateDashboardNav(); L12 async callback handleLogout(); L17 callback isActive(href: string); L37 callback (inline callback)(item) |
| `components/associate/digital-showcases-panel.tsx` | TSX / React · 11,413 bytes · 94 lines | Reusable UI or feature component<br>imports: react, next/image, next/link, swr, lucide-react, @/lib/notify, @/components/ui/button, @/components/ui/badge, @/components/ui/textarea, @/components/ui/input<br>exports: DigitalShowcasesPanel<br>functions/methods (19): L16 async callback fetcher(url: string); L18 function DigitalShowcasesPanel({ listings }: { listings: Listing[] }); L23 callback (inline callback)(record); L24 callback (inline callback)(listing); L30 async callback create(listingId: string); L42 async callback copyLink(slug: string); L47 async callback updatePresentation(showcase: Overview["showcases"][number], action: "save" \| "submit"); L78 callback (inline callback)(showcase); L79 callback (inline callback)(item); L84 callback (inline callback)(event); L84 callback (inline callback)(current); L84 callback (inline callback)(event); L84 callback (inline callback)(current); L84 callback (inline callback)(); L84 callback (inline callback)(); L85 callback (inline callback)(); L90 callback (inline callback)(listing); L90 callback (inline callback)(item); L90 callback (inline callback)() |
| `components/associate/leads-list.tsx` | TSX / React · 31,393 bytes · 806 lines | Reusable UI or feature component<br>imports: react, @/components/ui/table, @/components/ui/button, @/components/ui/input, @/components/ui/select, @/components/ui/dialog, @/components/ui/textarea, @/components/ui/badge, @/components/ui/card, lucide-react, @/lib/models, @/lib/lead-followups<br>exports: default export<br>functions/methods (37): L79 function toLocalInputValue(date: Date); L99 function AssociateLeadsList(); L126 async callback (inline callback)(); L153 callback (inline callback)(); L157 async callback handleStatusChange(leadId: string, newStatus: LeadStatus); L176 async callback handleAddNote(); L202 callback openFollowUp(lead: LeadWithId); L210 async callback handleSaveFollowUp(); L240 callback (inline callback)(); L250 async callback clearFollowUp(); L273 callback formatDate(date: string \| Date); L281 callback formatTime(date: string \| Date); L365 callback (inline callback)(tab); L372 callback (inline callback)(); L393 callback (inline callback)(e); L401 callback (inline callback)(v); L415 callback (inline callback)(v); L427 callback (inline callback)(); L458 callback (inline callback)(lead); L495 callback (inline callback)(v); L515 callback (inline callback)(); L550 callback (inline callback)(); L565 callback (inline callback)(); L575 callback (inline callback)(); L585 callback (inline callback)(); L597 callback (inline callback)(); L625 callback (inline callback)(); L625 callback (inline callback)(p); L636 callback (inline callback)(); L636 callback (inline callback)(p); L646 callback (inline callback)(open); L662 callback (inline callback)(e); L667 callback (inline callback)(v); L673 callback (inline callback)(outcome); L688 callback (inline callback)(e); L722 callback (inline callback)(note, i); L740 callback (inline callback)(e) |
| `components/associate/welcome-benefit-dialog.tsx` | TSX / React · 3,175 bytes · 79 lines | Reusable UI or feature component<br>imports: next/navigation, @/components/ui/button, @/components/ui/dialog<br>exports: WelcomeBenefitDialog<br>functions/methods (2): L21 function WelcomeBenefitDialog({ open, onOpenChange, awarded = false, amount = 5 }: WelcomeBenefitDialogProps); L68 callback (inline callback)() |
| `components/auth/apple-sign-in-button.tsx` | TSX / React · 3,217 bytes · 85 lines | Reusable UI or feature component<br>imports: react, @/components/ui/button<br>exports: default export<br>functions/methods (3): L13 function AppleSignInButton({ mode, userType = "customer", disabled = false, onError }: AppleSignInButtonProps); L16 callback handleAppleSignIn(); L29 async callback (inline callback)(result) |
| `components/auth/google-sign-in-button.tsx` | TSX / React · 3,661 bytes · 98 lines | Reusable UI or feature component<br>imports: react, @/lib/firebase, @/lib/social-auth, @/components/ui/button<br>exports: default export<br>functions/methods (2): L16 function GoogleSignInButton({ mode = "login", userType = "customer", onSuccess, onError, disabled = false, }: GoogleSignInButtonProps); L46 async callback handleGoogleSignIn() |
| `components/auth/list-land-promo.tsx` | TSX / React · 4,668 bytes · 110 lines | Reusable UI or feature component<br>imports: next/link, @/components/sections/youtube-facade, lucide-react<br>exports: default export<br>functions/methods (3): L29 function ListLandPromo(); L70 callback (inline callback)(step, index); L92 callback (inline callback)(stat) |
| `components/auth/msg91-captcha.tsx` | TSX / React · 781 bytes · 23 lines | Reusable UI or feature component<br>imports: react, ./msg91-widget<br>exports: Msg91Captcha<br>functions/methods (3): L11 function Msg91Captcha(); L14 callback (inline callback)(); L18 callback (inline callback)() |
| `components/auth/msg91-widget.ts` | TypeScript · 8,939 bytes · 252 lines | Reusable UI or feature component<br>exports: WidgetError, MSG91_OTP_LENGTH, isWidgetConfigured, mountCaptcha, ensureWidgetReady, sendWidgetOtp, retryWidgetOtp, verifyWidgetOtp<br>functions/methods (40): L27 constructor(message: string, readonly code: "load_failed" \| "not_configured" \| "rejected" \| "timeout", readonly detail?: string); L38 function failureDetail(data: unknown); L41 callback (inline callback)(part); L51 function rejection(operation: string, data: unknown); L64 function isWidgetConfigured(); L74 function getCaptchaContainer(); L85 function ensureCaptchaContainer(); L90 function mountCaptcha(host: HTMLElement); L94 callback (inline callback)(); L100 function widgetWindow(); L104 function loadScript(url: string); L105 callback (inline callback)(resolve, reject); L113 callback (inline callback)(); L114 callback (inline callback)(); L122 async function loadSdk(); L139 function waitForMethods(); L140 callback (inline callback)(resolve, reject); L142 callback check(); L159 function ensureWidgetReady(); L168 async callback (inline callback)(); L177 callback success(); L178 callback failure(); L184 callback (inline callback)(); L190 function messageOf(data: unknown); L196 function isSuccess(data: unknown); L200 function callWidget(operation: string, invoke: (onSuccess: WidgetSuccess, onFailure: WidgetFailure) => void); L204 callback (inline callback)(resolve, reject); L206 callback (inline callback)(); L212 callback finish(action: () => void); L221 callback (inline callback)(data); L221 callback (inline callback)(); L222 callback (inline callback)(data); L222 callback (inline callback)(); L225 callback (inline callback)(); L231 async function sendWidgetOtp(identifier: string); L233 callback (inline callback)(ok, fail); L240 async function retryWidgetOtp(reqId: string); L242 callback (inline callback)(ok, fail); L246 async function verifyWidgetOtp(otp: string, reqId: string); L248 callback (inline callback)(ok, fail) |
| `components/auth/otp-code-field.tsx` | TSX / React · 3,259 bytes · 108 lines | Reusable UI or feature component<br>imports: input-otp, @/components/ui/input-otp<br>exports: OtpCodeField, maskPhoneForDisplay<br>functions/methods (3): L22 function OtpCodeField({ value, onChange, onComplete, disabled, maskedPhone, length = 6, notice, resendInSeconds, sending, onResend, onChangeNumber, }: OtpCodeFieldProps); L67 callback (inline callback)(_, index); L105 function maskPhoneForDisplay(phone: string) |
| `components/auth/phone-number-field.tsx` | TSX / React · 1,663 bytes · 62 lines | Reusable UI or feature component<br>imports: @/components/ui/input, @/lib/utils, @/lib/phone<br>exports: PhoneNumberField<br>functions/methods (2): L16 function PhoneNumberField({ id, phone, onPhoneChange, disabled, size = "md", label = "Mobile number", }: PhoneNumberFieldProps); L51 callback (inline callback)(event) |
| `components/auth/phone-otp-login.tsx` | TSX / React · 4,121 bytes · 126 lines | Reusable UI or feature component<br>imports: react, @/components/ui/button, @/components/auth/phone-number-field, @/components/auth/otp-code-field, @/components/auth/use-otp-challenge, @/components/auth/msg91-captcha, @/lib/phone<br>exports: PhoneOtpLogin<br>functions/methods (10): L18 function PhoneOtpLogin({ preferredRole, preferredPath }: PhoneOtpLoginProps); L25 async callback sendCode(); L35 async callback verify(value = code); L47 callback (inline callback)(); L61 callback handleSubmit(event: React.FormEvent); L72 callback (inline callback)(value); L76 callback (inline callback)(value); L83 callback (inline callback)(); L84 callback (inline callback)(); L94 callback (inline callback)(value) |
| `components/auth/use-otp-challenge.ts` | TypeScript · 6,909 bytes · 183 lines | Reusable UI or feature component<br>imports: react, ./msg91-widget<br>exports: OtpPurpose, OtpRequestError, OtpProof, useOtpChallenge<br>functions/methods (12): L11 constructor(message: string, readonly status: number, readonly code?: string); L43 function widgetFailureMessage(error: unknown, fallback: string); L53 function useOtpChallenge(purpose: OtpPurpose); L59 callback (inline callback)(); L65 callback (inline callback)(); L67 callback (inline callback)(); L72 callback (inline callback)(); L76 callback (inline callback)(phone: string); L80 async callback (inline callback)(); L93 callback (inline callback)(); L153 async callback (inline callback)(code: string); L165 callback (inline callback)() |
| `components/blog/block-editor/editor-canvas.tsx` | TSX / React · 38,185 bytes · 1,037 lines | Reusable UI or feature component<br>imports: @tiptap/react, @tiptap/pm/state, @tiptap/starter-kit, @tiptap/extension-placeholder, @tiptap/extension-image, @tiptap/extension-link, @tiptap/extension-text-align, @tiptap/extension-underline, @tiptap/extension-table, @tiptap/extension-table-row, @tiptap/extension-table-cell, @tiptap/extension-table-header, … (19 total)<br>exports: EditorCanvas<br>functions/methods (74): L12 method addAttributes(); L17 callback parseHTML(element); L18 callback renderHTML(attributes); L80 function TableSizePicker({ onSelect, onClose }: { onSelect: (rows: number, cols: number) => void onClose: () => void }); L101 callback (inline callback)(); L103 callback (inline callback)(_, rowIdx); L104 callback (inline callback)(_, colIdx); L114 callback (inline callback)(); L115 callback (inline callback)(); L127 callback (inline callback)(); L143 function EditorCanvas({ content, onChange, placeholder = "Start writing or type '/' to insert a block...", className, onBlockSelect, onEditorReady }: EditorCanvasProps); L214 callback placeholder({ node }); L245 callback onUpdate({ editor }); L248 callback onSelectionUpdate({ editor }); L292 callback (inline callback)(prev); L316 callback handleClick(view, pos, event); L346 callback handleKeyDown(view, event); L421 callback (inline callback)(prev); L426 callback (inline callback)(prev); L451 callback (inline callback)(prev); L455 callback (inline callback)(prev); L503 callback (inline callback)(query: string); L507 callback (inline callback)(b); L510 callback (inline callback)(k); L515 async callback (inline callback)(file: File); L538 callback (inline callback)(); L539 callback handleDrop(e: DragEvent); L550 callback (inline callback)(e); L552 callback (inline callback)(); L560 callback (inline callback)(); L567 callback (inline callback)(); L568 callback handleClick(); L576 callback (inline callback)(); L580 callback (inline callback)(); L581 callback handleClick(e: MouseEvent); L590 callback (inline callback)(); L593 callback (inline callback)(type: string, tableRows?: number, tableCols?: number); L652 callback (inline callback)(e); L674 callback (inline callback)(); L683 callback (inline callback)(); L703 callback (inline callback)(e); L728 callback (inline callback)(); L736 callback (inline callback)(); L744 callback (inline callback)(); L752 callback (inline callback)(); L764 callback (inline callback)(); L772 callback (inline callback)(); L780 callback (inline callback)(); L788 callback (inline callback)(); L800 callback (inline callback)(); L808 callback (inline callback)(); L816 callback (inline callback)(); L824 callback (inline callback)(); L836 callback (inline callback)(); L853 callback (inline callback)(); L863 callback (inline callback)(el); L864 callback (inline callback)(); L864 callback (inline callback)(v); L874 callback (inline callback)(rows, cols); L877 callback (inline callback)(); L884 callback (inline callback)(); L896 callback (inline callback)(); L904 callback (inline callback)(); L912 callback (inline callback)(); L920 callback (inline callback)(); L949 callback (inline callback)(e); L960 callback (inline callback)(); L972 callback (inline callback)(block, idx); L978 callback (inline callback)(e); L983 callback (inline callback)(); L998 callback (inline callback)(rows, cols); L999 callback (inline callback)(); L1008 callback (inline callback)(e); L1013 callback (inline callback)() |
| `components/blog/block-editor/floating-toolbar.tsx` | TSX / React · 9,861 bytes · 303 lines | Reusable UI or feature component<br>imports: @tiptap/core, @/lib/utils, lucide-react, react<br>exports: FloatingToolbar<br>functions/methods (23): L28 function FloatingToolbar({ editor, position, blockType }: FloatingToolbarProps); L36 callback (inline callback)(); L37 callback handleClickOutside(e: MouseEvent); L43 callback (inline callback)(); L57 callback getImagePos(); L66 callback handleImageSize(width: string); L76 callback handleImagePixelSize(widthPx: number); L86 callback handleCustomSizeApply(); L121 callback (inline callback)(); L133 callback (inline callback)(opt); L137 callback (inline callback)(); L150 callback (inline callback)(px); L154 callback (inline callback)(); L170 callback (inline callback)(e); L177 callback (inline callback)(); L189 callback (inline callback)(e); L212 callback (inline callback)(); L232 callback (inline callback)(); L243 callback (inline callback)(); L254 callback (inline callback)(); L265 callback (inline callback)(); L280 callback (inline callback)(); L292 callback (inline callback)() |
| `components/blog/block-editor/index.tsx` | TSX / React · 169 bytes · 5 lines | Reusable UI or feature component<br>exports: EditorCanvas, FloatingToolbar, SidebarInspector |
| `components/blog/block-editor/sidebar-inspector.tsx` | TSX / React · 24,490 bytes · 678 lines | Reusable UI or feature component<br>imports: @tiptap/core, @/lib/utils, react, lucide-react<br>exports: SidebarInspector<br>functions/methods (38): L36 function CollapsibleSection({ title, icon: Icon, children, defaultOpen = true }: { title: string icon: React.ElementType children: React.ReactNode defaultOpen?: boolean …; L53 callback (inline callback)(); L76 function ColorPicker({ label, value, onChange }: { label: string value: string onChange: (color: string) => void }); L98 callback (inline callback)(e); L104 callback (inline callback)(e); L110 callback (inline callback)(color); L114 callback (inline callback)(); L128 function FontSizeSelector({ value, onChange }: { value: string onChange: (size: string) => void }); L150 callback (inline callback)(e); L153 callback (inline callback)(size); L163 function SidebarInspector({ editor, activeBlock, onClose }: SidebarInspectorProps); L166 callback getBlockName(); L184 callback renderBlockSettings(); L201 callback (inline callback)(size); L214 callback (inline callback)(align); L218 callback (inline callback)(); L257 callback (inline callback)(color); L262 callback (inline callback)(color); L301 callback getImagePos(); L309 callback (inline callback)(node, pos); L317 callback handleImageSizeChange(width: string, height: string); L334 callback handlePresetSize(width: number); L343 callback handlePercentSize(percent: string); L361 callback (inline callback)(e); L378 callback (inline callback)(size); L382 callback (inline callback)(); L395 callback (inline callback)(size); L399 callback (inline callback)(); L419 callback (inline callback)(e); L420 callback (inline callback)(e); L435 callback (inline callback)(e); L436 callback (inline callback)(e); L501 callback (inline callback)(); L508 callback (inline callback)(); L515 callback (inline callback)(); L522 callback (inline callback)(); L592 callback (inline callback)(); L604 callback (inline callback)() |
| `components/blog/blog-grid.tsx` | TSX / React · 3,312 bytes · 97 lines | Reusable UI or feature component<br>imports: react, next/link, next/image, @/components/ui/card<br>exports: default export<br>functions/methods (4): L21 function BlogGrid(); L25 callback (inline callback)(); L26 async callback fetchPosts(); L57 callback (inline callback)(post) |
| `components/blog/editor-toolbar.tsx` | TSX / React · 19,037 bytes · 606 lines | Reusable UI or feature component<br>imports: react, @tiptap/core, @/components/ui/toggle, @/components/ui/button, @/components/ui/separator, @/components/ui/input, @/components/ui/label, @/components/ui/tooltip, @/components/ui/popover, @/components/ui/dropdown-menu, lucide-react<br>exports: EditorToolbar<br>functions/methods (48): L63 function ToggleButton({ tooltip, pressed, onToggle, disabled, children }: ToggleButtonProps); L90 function ActionButton({ tooltip, onClick, disabled, children }: ActionButtonProps); L111 function ToolbarSeparator(); L117 function LinkPopover({ editor }: { editor: Editor }); L122 callback handleOpen(isOpen: boolean); L127 callback (inline callback)(); L135 callback (inline callback)(); L163 callback (inline callback)(e); L164 callback (inline callback)(e); L191 function ImagePopover({ editor }: { editor: Editor }); L197 callback (inline callback)(); L206 async callback (inline callback)(e: React.ChangeEvent<HTMLInputElement>); L259 callback (inline callback)(e); L260 callback (inline callback)(e); L280 callback (inline callback)(e); L314 function TableMenu({ editor }: { editor: Editor }); L332 callback (inline callback)(); L341 callback (inline callback)(); L347 callback (inline callback)(); L353 callback (inline callback)(); L360 callback (inline callback)(); L366 callback (inline callback)(); L372 callback (inline callback)(); L379 callback (inline callback)(); L393 function ColorPickerButton({ editor }: { editor: Editor }); L411 callback (inline callback)(e); L423 function EditorToolbar({ editor }: { editor: Editor }); L429 callback (inline callback)(); L436 callback (inline callback)(); L448 callback (inline callback)(); L455 callback (inline callback)(); L462 callback (inline callback)(); L469 callback (inline callback)(); L476 callback (inline callback)(); L488 callback (inline callback)(); L495 callback (inline callback)(); L502 callback (inline callback)(); L509 callback (inline callback)(); L520 callback (inline callback)(); L527 callback (inline callback)(); L534 callback (inline callback)(); L541 callback (inline callback)(); L552 callback (inline callback)(); L559 callback (inline callback)(); L566 callback (inline callback)(); L573 callback (inline callback)(); L583 callback (inline callback)(); L600 callback (inline callback)() |
| `components/blog/rich-text-editor.tsx` | TSX / React · 3,501 bytes · 108 lines | Reusable UI or feature component<br>imports: @tiptap/react, @tiptap/starter-kit, @tiptap/extension-image, @tiptap/extension-link, @tiptap/extension-placeholder, @tiptap/extension-text-align, @tiptap/extension-underline, @tiptap/extension-text-style, @tiptap/extension-color, @tiptap/extension-table, @tiptap/extension-table-row, @tiptap/extension-table-cell, … (14 total)<br>exports: default export<br>functions/methods (2): L24 function RichTextEditor({ content, onChange, placeholder }: RichTextEditorProps); L75 callback onUpdate({ editor }) |
| `components/blog/table-of-contents.tsx` | TSX / React · 2,673 bytes · 88 lines | Reusable UI or feature component<br>imports: react, @/components/ui/card<br>exports: default export<br>functions/methods (7): L16 function TableOfContents({ content }: TableOfContentsProps); L19 callback (inline callback)(); L26 callback (inline callback)(heading, index); L62 callback (inline callback)(item); L79 callback (inline callback)(t); L80 callback (inline callback)(t); L81 callback (inline callback)(t) |
| `components/dashboard/dashboard-bottom-nav.tsx` | TSX / React · 8,350 bytes · 243 lines | Reusable UI or feature component<br>imports: next/link, react, next/navigation, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (15): L41 function getNavItems(userRole: UserRole); L78 function getPrimaryAction(userRole: UserRole); L94 function getMoreItems(userRole: UserRole); L123 function DashboardBottomNav({ userRole }: DashboardBottomNavProps); L131 callback (inline callback)(); L133 callback dismissOutside(event: PointerEvent); L136 callback dismissEscape(event: KeyboardEvent); L141 callback (inline callback)(); L149 callback isActive(href: string); L151 callback (inline callback)(item); L183 callback (inline callback)({ label, href, icon: Icon }); L188 callback (inline callback)(); L203 callback (inline callback)({ label, href, icon: Icon }); L227 callback (inline callback)(); L227 callback (inline callback)(open) |
| `components/dashboard/dashboard-header.tsx` | TSX / React · 5,623 bytes · 164 lines | Reusable UI or feature component<br>imports: next/link, next/navigation, @/components/ui/button, @/components/ui/profile-trigger, @/components/ui/dropdown-menu, lucide-react, @/components/mobile/median-notification-center<br>exports: default export<br>functions/methods (6): L23 function DashboardHeader({ userName, profilePicture, userRole }: DashboardHeaderProps); L26 async callback handleLogout(); L31 callback getRoleBadgeColor(); L44 callback getDashboardPath(); L60 callback getProfilePath(); L76 callback getSettingsPath() |
| `components/dashboard/dashboard-layout-wrapper.tsx` | TSX / React · 2,145 bytes · 66 lines | Reusable UI or feature component<br>imports: react, ./dashboard-header, ./unified-sidebar, ./dashboard-bottom-nav, @/components/layout/page-transition<br>exports: default export<br>functions/methods (5): L19 function DashboardLayoutWrapper({ children, userRole, userName, profilePicture, }: DashboardLayoutWrapperProps); L28 callback (inline callback)(); L29 callback (inline callback)(mutations); L30 callback (inline callback)(mutation); L44 callback (inline callback)() |
| `components/dashboard/dashboard-nav.tsx` | TSX / React · 2,616 bytes · 83 lines | Reusable UI or feature component<br>imports: next/link, next/navigation, @/components/ui/button<br>exports: default export<br>functions/methods (3): L11 function DashboardNav({ role }: DashboardNavProps); L15 async callback handleLogout(); L20 callback isActive(href: string) |
| `components/dashboard/dashboard-sidebar.tsx` | TSX / React · 4,004 bytes · 117 lines | Reusable UI or feature component<br>imports: next/link, next/navigation, react, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (6): L27 function DashboardSidebar({ userRole, userName }: DashboardSidebarProps); L32 async callback handleLogout(); L37 callback isActive(href: string); L63 callback (inline callback)(); L85 callback (inline callback)(item); L91 callback (inline callback)() |
| `components/dashboard/page-header.tsx` | TSX / React · 1,415 bytes · 58 lines | Reusable UI or feature component<br>imports: react, next/navigation, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (2): L17 function PageHeader({ title, description, showBackButton = false, backHref, actions, }: PageHeaderProps); L26 callback handleBack() |
| `components/dashboard/unified-sidebar.tsx` | TSX / React · 11,319 bytes · 320 lines | Reusable UI or feature component<br>imports: react, next/link, next/navigation, @/components/ui/button, @/lib/utils, lucide-react<br>exports: default export<br>functions/methods (13): L64 callback getNavConfig(role: UserRole); L194 function UnifiedSidebar({ userRole }: UnifiedSidebarProps); L202 callback isActive(href: string); L204 callback toggleSection(title: string); L205 callback (inline callback)(prev); L211 callback SidebarContent(); L219 callback (inline callback)(); L233 callback (inline callback)(section); L238 callback (inline callback)(); L257 callback (inline callback)(item); L264 callback (inline callback)(); L293 callback (inline callback)(); L303 callback (inline callback)() |
| `components/debug/LinkValidatorDebug.tsx` | TSX / React · 2,177 bytes · 69 lines | Reusable UI or feature component<br>imports: @/lib/link-validator, react<br>exports: LinkValidatorDebug<br>functions/methods (3): L19 function LinkValidatorDebug({ links, showInProduction = false }: LinkValidatorDebugProps); L23 callback (inline callback)(); L55 callback (inline callback)(link, idx) |
| `components/enquiry/verified-enquiry-form.tsx` | TSX / React · 8,973 bytes · 249 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button, @/components/ui/input, @/components/ui/textarea, @/components/ui/checkbox, @/components/auth/phone-number-field, @/components/auth/otp-code-field, @/components/auth/use-otp-challenge, @/components/auth/msg91-captcha, @/lib/phone<br>exports: VerifiedEnquiryTarget, VerifiedEnquiryForm<br>functions/methods (15): L32 function VerifiedEnquiryForm({ target, propertyName, onSuccess, idPrefix = "enquiry" }: VerifiedEnquiryFormProps); L47 async callback sendCode(); L57 async callback verifyAndSubmit(value = code); L80 callback (inline callback)(); L92 callback handleSubmit(event: React.FormEvent); L122 callback (inline callback)(event); L133 callback (inline callback)(value); L137 callback (inline callback)(value); L144 callback (inline callback)(); L145 callback (inline callback)(); L156 callback (inline callback)(value); L170 callback (inline callback)(event); L183 callback (inline callback)(event); L193 callback (inline callback)(value); L211 callback (inline callback)(event) |
| `components/favorites/saved-properties-view.tsx` | TSX / React · 4,511 bytes · 95 lines | Reusable UI or feature component<br>imports: next/link, lucide-react, @/components/ui/button, @/components/property/property-card, @/hooks/use-favorites, @/lib/favorites-local<br>exports: default export<br>functions/methods (4): L12 function SavedPropertiesView(); L46 callback (inline callback)(); L60 callback (inline callback)(property); L83 callback (inline callback)() |
| `components/forms/admin-login-form.tsx` | TSX / React · 2,853 bytes · 95 lines | Reusable UI or feature component<br>imports: react, next/navigation, @/components/ui/button, @/components/ui/input<br>exports: default export<br>functions/methods (4): L9 function AdminLoginForm(); L15 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L17 callback (inline callback)(prev); L20 async callback handleSubmit(e: React.FormEvent) |
| `components/forms/admin-register-form.tsx` | TSX / React · 5,094 bytes · 178 lines | Reusable UI or feature component<br>imports: react, next/navigation, @/components/ui/button, @/components/ui/input<br>exports: default export<br>functions/methods (4): L9 function AdminRegisterForm(); L22 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L24 callback (inline callback)(prev); L27 async callback handleSubmit(e: React.FormEvent) |
| `components/forms/agent-login-form.tsx` | TSX / React · 2,683 bytes · 93 lines | Reusable UI or feature component<br>imports: react, next/navigation, @/components/ui/button, @/components/ui/input<br>exports: default export<br>functions/methods (4): L9 function AssociateLoginForm(); L15 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L17 callback (inline callback)(prev); L20 async callback handleSubmit(e: React.FormEvent) |
| `components/forms/agent-register-form.tsx` | TSX / React · 6,038 bytes · 198 lines | Reusable UI or feature component<br>imports: react, next/navigation, @/components/ui/button, @/components/ui/input, @/lib/notify, @/lib/agreement-links<br>exports: default export<br>functions/methods (7): L11 function AssociateRegisterForm(); L25 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L27 callback (inline callback)(prev); L30 callback handleAgreementChange(agreementId: string, accepted: boolean); L31 callback (inline callback)(prev); L34 async callback handleSubmit(e: React.FormEvent); L50 callback (inline callback)(accepted) |
| `components/forms/agreement-checkbox.tsx` | TSX / React · 2,165 bytes · 64 lines | Reusable UI or feature component<br>imports: react, @/components/ui/checkbox, lucide-react, @/lib/agreement-links<br>exports: AgreementCheckbox<br>functions/methods (4): L14 function AgreementCheckbox({ userType, agreementAccepted, onAgreementChange, }: AgreementCheckboxProps); L29 callback (inline callback)(agreement); L37 callback (inline callback)(checked); L51 callback (inline callback)(e) |
| `components/forms/associate-login-form.tsx` | TSX / React · 3,993 bytes · 120 lines | Reusable UI or feature component<br>imports: react, @/components/ui/button, @/components/ui/input, @/components/auth/phone-otp-login<br>exports: default export<br>functions/methods (6): L9 function associateNextPath(); L15 function AssociateLoginForm(); L21 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L23 callback (inline callback)(prev); L26 async callback handleSubmit(e: React.FormEvent); L110 callback (inline callback)() |
| `components/forms/associate-register-form.tsx` | TSX / React · 7,745 bytes · 256 lines | Reusable UI or feature component<br>imports: react, @/components/ui/button, @/components/ui/input, @/lib/notify, @/components/associate/welcome-benefit-dialog, @/components/auth/phone-number-field, @/components/auth/otp-code-field, @/components/auth/use-otp-challenge, @/components/auth/msg91-captcha<br>exports: default export<br>functions/methods (13): L14 function AssociateRegisterForm(); L31 async callback sendCode(); L41 callback finishRegistration(destination: string); L45 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L47 callback (inline callback)(prev); L50 async callback handleSubmit(e: React.FormEvent); L95 callback (inline callback)(); L176 callback (inline callback)(value); L176 callback (inline callback)(prev); L215 callback (inline callback)(value); L225 callback (inline callback)(); L226 callback (inline callback)(); L249 callback (inline callback)(open) |
| `components/forms/contact-form.tsx` | TSX / React · 4,604 bytes · 158 lines | Reusable UI or feature component<br>imports: react, @/components/ui/button, @/components/ui/input, @/components/ui/textarea, @/lib/notify<br>exports: default export<br>functions/methods (5): L19 function ContactForm(); L31 callback handleChange(e: React.ChangeEvent<HTMLInputElement \| HTMLTextAreaElement>); L33 callback (inline callback)(prev); L36 async callback handleSubmit(e: React.FormEvent); L56 callback (inline callback)() |
| `components/forms/document-upload-field.tsx` | TSX / React · 6,430 bytes · 178 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button, @/lib/models<br>exports: default export<br>functions/methods (6): L11 function DocumentUploadField({ label, hint, value, onChange, }: { label: string hint: string value?: LandDocumentFile onChange: (doc: LandDocumentFile \| undefined) => vo…; L29 async callback handleFile(file: File); L69 callback onInputChange(e: React.ChangeEvent<HTMLInputElement>); L100 callback (inline callback)(); L153 callback (inline callback)(); L165 callback (inline callback)() |
| `components/forms/login-form.tsx` | TSX / React · 4,858 bytes · 146 lines | Reusable UI or feature component<br>imports: react, @/components/ui/button, @/components/ui/input, @/components/auth/google-sign-in-button, @/components/auth/apple-sign-in-button, @/components/auth/phone-otp-login<br>exports: default export<br>functions/methods (7): L11 function LoginForm(); L19 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L21 callback (inline callback)(prev); L24 async callback handleSubmit(e: React.FormEvent); L109 callback (inline callback)(); L131 callback (inline callback)(err); L138 callback (inline callback)(err) |
| `components/forms/property-form-multistep.tsx` | TSX / React · 12,839 bytes · 337 lines | Reusable UI or feature component<br>imports: react, next/navigation, @/components/ui/button, lucide-react, @/components/i18n/language-provider, ./property-form-step-1, ./property-form-step-2, ./property-form-step-3, ./property-form-step-4<br>exports: default export<br>functions/methods (14): L13 function PropertyFormMultiStep({ apiEndpoint = "/api/associate/properties", initialData, isEdit = false, onSubmit, // Declare the onSubmit variable here }: { apiEndpoint…; L93 callback normalizeArrayField(value: any); L113 callback (inline callback)(); L143 callback handleStepChange(field: string, value: any); L144 callback (inline callback)(prev: any); L145 callback (inline callback)(prev); L153 callback (inline callback)(); L156 callback (inline callback)(); L163 callback (inline callback)(); L166 callback validateRequiredFields(); L181 callback handleNext(); L187 callback handlePrev(); L193 async callback handleSubmit(); L271 callback (inline callback)(step, idx) |
| `components/forms/property-form-office-space.tsx` | TSX / React · 52,646 bytes · 1,188 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (84): L212 function PropertyFormOfficeSpace({ formData, onChange }: { formData: any onChange: (field: string, value: any) => void }); L224 callback updateOfficeSpace(field: string, value: any); L228 callback updateCommercialLease(field: string, value: any); L235 callback addSeatConfig(); L247 callback updateSeatConfig(index: number, field: string, value: any); L253 callback removeSeatConfig(index: number); L254 callback (inline callback)(_, i); L261 callback toggleAmenity(amenity: string); L263 callback (inline callback)(a); L304 callback (inline callback)(e); L308 callback (inline callback)(type); L318 callback (inline callback)(e); L322 callback (inline callback)(grade); L332 callback (inline callback)(e); L336 callback (inline callback)(opt); L346 callback (inline callback)(e); L350 callback (inline callback)(model); L364 callback (inline callback)(e); L374 callback (inline callback)(e); L384 callback (inline callback)(e); L394 callback (inline callback)(e); L407 callback (inline callback)(e); L417 callback (inline callback)(e); L456 callback (inline callback)(config, index); L462 callback (inline callback)(); L474 callback (inline callback)(e); L477 callback (inline callback)(type); L487 callback (inline callback)(e); L498 callback (inline callback)(e); L509 callback (inline callback)(e); L518 callback (inline callback)(e); L547 callback (inline callback)(e); L557 callback (inline callback)(e); L567 callback (inline callback)(e); L577 callback (inline callback)(e); L590 callback (inline callback)(e); L600 callback (inline callback)(e); L620 callback (inline callback)(e); L624 callback (inline callback)(opt); L636 callback (inline callback)(e); L651 callback (inline callback)(e); L661 callback (inline callback)(e); L676 callback (inline callback)({ key, label }); L689 callback (inline callback)(e); L712 callback (inline callback)(e); L722 callback (inline callback)(e); L735 callback (inline callback)({ key, label }); L748 callback (inline callback)(e); L759 callback (inline callback)(tier); L766 callback (inline callback)(); L768 callback (inline callback)(t); L803 callback (inline callback)(e); L813 callback (inline callback)(e); L823 callback (inline callback)(e); L838 callback (inline callback)({ key, label }); L851 callback (inline callback)(e); L875 callback (inline callback)(e); L885 callback (inline callback)(e); L899 callback (inline callback)({ key, label }); L912 callback (inline callback)(e); L936 callback (inline callback)(e); L946 callback (inline callback)(e); L956 callback (inline callback)(e); L960 callback (inline callback)(opt); L969 callback (inline callback)(e); L973 callback (inline callback)(opt); L986 callback (inline callback)(e); L996 callback (inline callback)(e); L1006 callback (inline callback)(e); L1020 callback (inline callback)({ key, label }); L1033 callback (inline callback)(e); L1047 callback (inline callback)(amenity); L1051 callback (inline callback)(); L1072 callback (inline callback)(); L1086 callback (inline callback)(e); L1090 callback (inline callback)(type); L1100 callback (inline callback)(e); L1110 callback (inline callback)(e); L1123 callback (inline callback)(e); L1133 callback (inline callback)(e); L1143 callback (inline callback)(e); L1153 callback (inline callback)(e); L1166 callback (inline callback)(e); L1176 callback (inline callback)(e) |
| `components/forms/property-form-step-1.tsx` | TSX / React · 20,462 bytes · 484 lines | Reusable UI or feature component<br>imports: react, @/components/ui/combo-select, lucide-react, ./document-upload-field, ./voice-input-button, @/lib/models<br>exports: default export<br>functions/methods (36): L11 callback generateSlug(text: string); L26 function PropertyFormStep1({ formData, onChange, errors = {} }: any); L38 callback (inline callback)(value: string); L48 callback (inline callback)(raw: string); L52 callback (inline callback)(item: string); L53 callback (inline callback)(item: string); L60 callback (inline callback)(value: string); L67 callback (inline callback)(); L68 async callback loadDevelopers(); L84 callback (inline callback)(); L85 async callback loadCurrentUser(); L104 async callback handleAddDeveloper(name: string); L113 callback (inline callback)(prev); L113 callback (inline callback)(a, b); L122 callback handleDeveloperChange(value: string \| string[]); L124 callback (inline callback)(d); L130 callback (inline callback)(d); L137 callback setDocument(key: LandDocumentKey, doc: LandDocumentFile \| undefined); L160 callback (inline callback)(e); L173 callback (inline callback)(e); L198 callback (inline callback)(e); L232 callback (inline callback)(e); L240 callback (inline callback)(); L263 callback (inline callback)(e); L271 callback (inline callback)(next); L304 callback (inline callback)(e); L320 callback (inline callback)(e); L339 callback (inline callback)(e); L360 callback (inline callback)(e); L378 callback (inline callback)(e); L393 callback (inline callback)(feature); L401 callback (inline callback)(e); L417 callback (inline callback)(e); L450 callback (inline callback)(e); L471 callback (inline callback)(doc); L477 callback (inline callback)(file) |
| `components/forms/property-form-step-2.tsx` | TSX / React · 14,793 bytes · 344 lines | Reusable UI or feature component<br>imports: react, @/lib/utils, ./voice-input-button<br>exports: default export<br>functions/methods (21): L32 function PropertyFormStep2({ formData, onChange, errors = {} }: any); L34 callback getPricePreview(value: number \| string \| undefined); L47 callback (inline callback)(); L61 callback (inline callback)(); L91 callback (inline callback)(e); L137 callback (inline callback)(e); L146 callback (inline callback)(e); L180 callback (inline callback)(e); L195 callback (inline callback)(e); L201 callback (inline callback)(e); L215 callback (inline callback)(e); L228 callback (inline callback)(e); L247 callback (inline callback)(e); L254 callback (inline callback)(next); L264 callback (inline callback)(e); L271 callback (inline callback)(next); L288 callback (inline callback)(feature); L296 callback (inline callback)(e); L310 callback (inline callback)(e); L325 callback (inline callback)(e); L335 callback (inline callback)(e) |
| `components/forms/property-form-step-3.tsx` | TSX / React · 8,133 bytes · 231 lines | Reusable UI or feature component<br>imports: react, @/components/ui/combo-select, lucide-react, ./voice-input-button<br>exports: default export<br>functions/methods (21): L14 function PropertyFormStep3({ formData, onChange }: any); L20 callback (inline callback)(); L21 async callback loadStates(); L34 async callback loadLocations(); L51 async callback handleAddState(name: string); L60 callback (inline callback)(prev); L60 callback (inline callback)(a, b); L69 async callback handleAddLocation(name: string); L82 callback (inline callback)(prev); L82 callback (inline callback)(a, b); L91 callback handleStateChange(value: string \| string[]); L96 callback handleLocationChange(value: string \| string[]); L115 callback (inline callback)(e); L122 callback (inline callback)(next); L159 callback (inline callback)(e); L174 callback (inline callback)(e); L181 callback (inline callback)(next); L191 callback (inline callback)(e); L198 callback (inline callback)(next); L210 callback (inline callback)(e); L221 callback (inline callback)(e) |
| `components/forms/property-form-step-4.tsx` | TSX / React · 19,773 bytes · 520 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/utils, @/lib/land-records<br>exports: default export<br>functions/methods (28): L23 function PropertyFormStep4({ formData, onChange }: any); L31 callback updateLandRecord(key: string, value: string); L35 async callback handleImageUpload(e: React.ChangeEvent<HTMLInputElement>, fieldName: string, isMultiple = false); L43 callback (inline callback)(prev); L44 callback (inline callback)(prev); L53 callback (inline callback)(prev); L68 callback (inline callback)(); L81 callback (inline callback)(prev); L102 callback (inline callback)(img); L112 callback (inline callback)(prev); L117 callback (inline callback)(prev); L118 callback (inline callback)(prev); L123 callback removeImage(fieldName: string, index?: number); L147 callback formatFileSize(bytes?: number); L154 callback getImageMeta(fieldName: string, index?: number); L162 callback SingleImageUpload({ fieldName, title, description, height = "h-48", }: { fieldName: string title: string description: string height?: string }); L211 callback (inline callback)(); L260 callback (inline callback)(e); L271 callback MultipleImageUpload({ fieldName, title, description, }: { fieldName: string title: string description: string }); L320 callback (inline callback)(url: string, index: number); L333 callback (inline callback)(); L371 callback (inline callback)(e); L418 callback (inline callback)(e); L435 callback (inline callback)(e); L457 callback (inline callback)(field); L466 callback (inline callback)(e); L481 callback (inline callback)(e); L484 callback (inline callback)(status) |
| `components/forms/property-form-wrapper.tsx` | TSX / React · 608 bytes · 21 lines | Reusable UI or feature component<br>imports: react<br>exports: default export<br>functions/methods (1): L11 function PropertyFormWrapper({ title, description, children }: PropertyFormWrapperProps) |
| `components/forms/quote-form.tsx` | TSX / React · 7,523 bytes · 235 lines | Reusable UI or feature component<br>imports: react, @/components/ui/button, @/components/ui/input, @/components/ui/textarea, @/lib/notify<br>exports: default export<br>functions/methods (5): L22 function QuoteForm(); L37 callback handleChange(e: React.ChangeEvent<HTMLInputElement \| HTMLTextAreaElement \| HTMLSelectElement>); L39 callback (inline callback)(prev); L42 async callback handleSubmit(e: React.FormEvent); L71 callback (inline callback)() |
| `components/forms/register-form.tsx` | TSX / React · 9,768 bytes · 306 lines | Reusable UI or feature component<br>imports: react, next/navigation, next/link, @/components/ui/button, @/components/ui/input, @/components/ui/select, @/components/auth/google-sign-in-button, @/components/auth/apple-sign-in-button, @/lib/notify, @/lib/agreement-links, @/components/auth/phone-number-field, @/components/auth/otp-code-field, … (14 total)<br>exports: default export<br>functions/methods (16): L19 function RegisterForm(); L37 async callback sendCode(); L47 callback handleChange(e: React.ChangeEvent<HTMLInputElement>); L49 callback (inline callback)(prev); L52 callback handleUserTypeChange(value: string); L53 callback (inline callback)(prev); L56 async callback handleSubmit(e: React.FormEvent); L105 callback (inline callback)(); L163 callback (inline callback)(value); L163 callback (inline callback)(prev); L220 callback (inline callback)(event); L241 callback (inline callback)(value); L251 callback (inline callback)(); L252 callback (inline callback)(); L288 callback (inline callback)(err); L297 callback (inline callback)(err) |
| `components/forms/voice-input-button.tsx` | TSX / React · 2,484 bytes · 68 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/i18n/language-provider, @/hooks/use-voice-search<br>exports: default export<br>functions/methods (3): L20 function VoiceInputButton({ value, onChange, separator = " ", fieldLabel, alignTop = false, }: VoiceInputButtonProps); L30 callback (inline callback)(); L34 callback (inline callback)(text: string) |
| `components/guides/guide-article-card.tsx` | TSX / React · 1,182 bytes · 30 lines | Reusable UI or feature component<br>imports: next/link, lucide-react<br>exports: GuideArticleCard<br>functions/methods (1): L4 function GuideArticleCard({ stateSlug, slug, title, description, }: { stateSlug: string slug: string title: string description: string }) |
| `components/guides/guide-ui.tsx` | TSX / React · 5,418 bytes · 76 lines | Reusable UI or feature component<br>imports: next/image, next/link, lucide-react, @/lib/land-guides<br>exports: GuideHero, Breadcrumbs, StateCard, PolicyCard, OfficialPortalNote, BackToGuides<br>functions/methods (7): L6 function GuideHero({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }); L20 function Breadcrumbs({ items }: { items: Array<{ label: string; href?: string }> }); L23 callback (inline callback)(item, index); L33 function StateCard({ name, slug, image, count }: { name: string; slug: string; image: string; count: number }); L51 function PolicyCard({ stateSlug, stateName, policy }: { stateSlug: string; stateName: string; policy: LandPolicyGuide }); L62 function OfficialPortalNote({ stateSlug, stateName }: { stateSlug: string; stateName: string }); L74 function BackToGuides({ href, label }: { href: string; label: string }) |
| `components/help/help-center.tsx` | TSX / React · 5,689 bytes · 137 lines | Reusable UI or feature component<br>imports: react, next/link, lucide-react, @/components/ui/button, @/components/ui/card, @/components/ui/input, @/lib/help-content<br>exports: default export<br>functions/methods (10): L23 function HelpCenter({ role, articles }: HelpCenterProps); L27 callback (inline callback)(); L30 callback (inline callback)([name, count]); L33 callback (inline callback)(); L34 callback (inline callback)(article); L56 callback (inline callback)(event); L67 callback (inline callback)({ name, count }); L74 callback (inline callback)(); L92 callback (inline callback)(); L103 callback (inline callback)(article) |
| `components/help/help-link.tsx` | TSX / React · 588 bytes · 20 lines | Reusable UI or feature component<br>imports: next/link, lucide-react<br>exports: default export<br>functions/methods (1): L9 function HelpLink({ slug, label = "Help" }: HelpLinkProps) |
| `components/i18n/language-provider.tsx` | TSX / React · 2,611 bytes · 82 lines | Reusable UI or feature component<br>imports: react, @/lib/i18n/google-translate, @/lib/i18n/hindi-typing, @/lib/i18n/page-translator, @/lib/i18n/shared<br>exports: LanguageProvider, useLanguage<br>functions/methods (10): L20 function storeLanguage(lang: Language); L24 function LanguageProvider({ initialLang, children }: { initialLang: Language; children: React.ReactNode }); L29 callback (inline callback)(next: Language); L46 callback (inline callback)(); L48 callback (inline callback)(); L61 callback (inline callback)(error); L62 callback (inline callback)(); L66 callback (inline callback)(); L73 callback (inline callback)(); L78 function useLanguage() |
| `components/i18n/language-toggle.tsx` | TSX / React · 3,365 bytes · 93 lines | Reusable UI or feature component<br>imports: lucide-react, @/lib/utils, ./language-provider<br>exports: LanguageToggle, LanguageIconButton, LanguageFloatingButton<br>functions/methods (5): L12 function LanguageToggle({ className }: { className?: string }); L26 callback (inline callback)(option); L35 callback (inline callback)(); L50 function LanguageIconButton({ className }: { className?: string }); L73 function LanguageFloatingButton({ className }: { className?: string }) |
| `components/icons/property-category-icons.tsx` | TSX / React · 2,732 bytes · 91 lines | Reusable UI or feature component<br>imports: react<br>exports: AgriculturalIcon, FarmhouseIcon, ResidentialIcon, CommercialIcon, IndustrialIcon<br>functions/methods (5): L7 function AgriculturalIcon({ size = 28, ...props }: IconProps); L25 function FarmhouseIcon({ size = 28, ...props }: IconProps); L43 function ResidentialIcon({ size = 28, ...props }: IconProps); L57 function CommercialIcon({ size = 28, ...props }: IconProps); L75 function IndustrialIcon({ size = 28, ...props }: IconProps) |
| `components/land/category-faqs.tsx` | TSX / React · 2,035 bytes · 46 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/category-faqs<br>exports: default export<br>functions/methods (4): L7 function CategoryFAQs({ faqs }: { faqs: CategoryFAQ[] }); L12 callback (inline callback)(faq, index); L20 callback (inline callback)(); L30 callback (inline callback)(point) |
| `components/land/land-type-listings.tsx` | TSX / React · 5,319 bytes · 151 lines | Reusable UI or feature component<br>imports: next/link, swr, lucide-react, @/lib/utils, @/lib/land-types-content<br>exports: default export<br>functions/methods (7): L9 callback fetcher(url: string); L9 callback (inline callback)(res); L30 function formatArea(listing: Listing); L38 function LandCard({ listing }: { listing: Listing }); L102 function LandTypeListings({ landType, label }: { landType: string; label: string }); L114 callback (inline callback)(_, i); L146 callback (inline callback)(listing) |
| `components/land/land-type-page-template.tsx` | TSX / React · 6,747 bytes · 168 lines | Reusable UI or feature component<br>imports: next/link, lucide-react, @/components/layout/header, @/components/land/land-type-listings, @/components/land/category-faqs, @/components/seo/breadcrumb-json-ld, @/lib/land-types-content, @/lib/category-faqs, @/lib/models<br>exports: LandTypePageContent, default export<br>functions/methods (5): L43 function LandTypePageTemplate({ content }: { content: LandTypePageContent }); L44 callback (inline callback)(t); L45 callback (inline callback)(faq); L109 callback (inline callback)(h); L152 callback (inline callback)(t) |
| `components/layout/bottom-nav.tsx` | TSX / React · 13,848 bytes · 432 lines | Reusable UI or feature component<br>imports: react, next/link, next/navigation, lucide-react<br>exports: default export<br>functions/methods (14): L37 function BottomNav(); L47 callback (inline callback)(); L49 callback dismissOutside(event: PointerEvent); L52 callback dismissEscape(event: KeyboardEvent); L57 callback (inline callback)(); L64 callback (inline callback)(); L68 async callback checkAuth(); L101 callback (inline callback)(); L115 callback isActive(path: string); L150 callback (inline callback)(item); L362 callback (inline callback)(); L362 callback (inline callback)(open); L403 callback (inline callback)({ label, href, icon: Icon }); L408 callback (inline callback)() |
| `components/layout/custom-head-tags.tsx` | TSX / React · 2,929 bytes · 89 lines | Reusable UI or feature component<br>imports: @/lib/mongodb, @/lib/head-tag-validation<br>exports: default export<br>functions/methods (7): L11 async function getActiveHeadTags(); L22 callback (inline callback)(tag); L23 callback (inline callback)(tag); L35 function shouldBlockTag(tagContent: string); L57 async function CustomHeadTags(); L63 callback (inline callback)(tag); L75 callback (inline callback)(tag) |
| `components/layout/footer.tsx` | TSX / React · 17,609 bytes · 341 lines | Reusable UI or feature component<br>imports: react, next/image, next/link, react-dom, lucide-react, @/lib/notify, @/lib/link-validator<br>exports: default export<br>functions/methods (19): L12 function Footer(); L22 callback (inline callback)(); L26 callback (inline callback)(); L29 callback (inline callback)(); L30 callback (inline callback)(); L33 callback toggleSection(section: string); L34 callback (inline callback)(prev); L40 async callback handleFormSubmit(e: React.FormEvent); L66 callback (inline callback)(); L83 callback PinterestIcon({ size = 18 }: { size?: number }); L156 callback FooterSection({ title, items, sectionKey, }: { title: string; items: { name: string; href: string }[]; sectionKey: string }); L166 callback (inline callback)(); L176 callback (inline callback)(item, idx); L239 callback (inline callback)(social); L278 callback (inline callback)(); L284 callback (inline callback)(e); L284 callback (inline callback)(prev); L285 callback (inline callback)(e); L285 callback (inline callback)(prev) |
| `components/layout/frontend-layout.tsx` | TSX / React · 3,209 bytes · 81 lines | Reusable UI or feature component<br>imports: react, next/navigation, ./mega-menu-header, @/components/mobile/median-app-header, ./navigation-progress, ./route-prefetcher, @/components/mobile/median-bridge, @/components/mobile/push-identity-sync, @/components/mobile/push-click-router, @/components/mobile/connectivity-recovery-controller, @/components/mobile/android-app-download-prompt, @/components/mobile/pull-to-refresh<br>exports: default export<br>functions/methods (4): L21 callback (inline callback)(); L22 callback (inline callback)(); L23 callback (inline callback)(); L25 function FrontendLayout({ children, isMedianApp }: { children: React.ReactNode; isMedianApp: boolean }) |
| `components/layout/head-tags-injector.tsx` | TSX / React · 2,396 bytes · 71 lines | Reusable UI or feature component<br>imports: react<br>exports: default export<br>functions/methods (3): L5 function HeadTagsInjector(); L6 callback (inline callback)(); L24 callback (inline callback)(child) |
| `components/layout/header-search.tsx` | TSX / React · 7,319 bytes · 192 lines | Reusable UI or feature component<br>imports: react, lucide-react, next/navigation<br>exports: default export<br>functions/methods (21): L14 function HeaderSearch(); L24 async callback (inline callback)(searchTerm: string); L41 callback (inline callback)(); L43 callback (inline callback)(); L46 callback (inline callback)(); L52 callback (inline callback)(); L53 callback handleKeyDown(e: KeyboardEvent); L57 callback (inline callback)(); L66 callback (inline callback)(); L70 callback (inline callback)(); L71 callback handleClickOutside(e: MouseEvent); L77 callback (inline callback)(); L80 callback handleSearch(); L89 callback handleResultClick(slug: string); L101 callback (inline callback)(); L103 callback (inline callback)(); L127 callback (inline callback)(e); L128 callback (inline callback)(e); L135 callback (inline callback)(); L158 callback (inline callback)(result); L161 callback (inline callback)() |
| `components/layout/header.tsx` | TSX / React · 237 bytes · 7 lines | Reusable UI or feature component<br>exports: default export<br>functions/methods (1): L5 function Header() |
| `components/layout/mega-menu-header.tsx` | TSX / React · 19,247 bytes · 465 lines | Reusable UI or feature component<br>imports: react, next/link, next/image, next/navigation, lucide-react, @/components/ui/dropdown-menu, @/lib/utils, @/components/i18n/language-toggle, @/lib/land-types-content<br>exports: default export<br>functions/methods (16): L42 callback (inline callback)(t); L53 function NavLink({ href, active, className, children, }: { href: string active: boolean className?: string children: ReactNode }); L80 function MegaMenuHeader(); L88 callback isActive(href: string); L93 callback (inline callback)(); L97 callback handleScroll(); L99 callback (inline callback)(); L129 callback (inline callback)(); L132 callback (inline callback)(); L136 async callback checkAuth(); L163 async callback handleLogout(); L169 callback getDashboardLink(); L176 callback getDashboardLabel(); L263 callback (inline callback)(type); L356 callback (inline callback)(); L413 callback (inline callback)(type) |
| `components/layout/navigation-progress.tsx` | TSX / React · 2,950 bytes · 100 lines | Reusable UI or feature component<br>imports: react, next/navigation<br>exports: default export<br>functions/methods (9): L13 function NavigationProgress(); L22 callback (inline callback)(); L32 callback (inline callback)(); L37 callback (inline callback)(); L41 callback (inline callback)(); L42 callback handleClick(e: MouseEvent); L58 callback (inline callback)(); L61 function startProgress(); L68 callback (inline callback)() |
| `components/layout/page-transition.tsx` | TSX / React · 1,830 bytes · 58 lines | Reusable UI or feature component<br>imports: react, next/navigation<br>exports: default export<br>functions/methods (6): L17 function PageTransition({ children }: PageTransitionProps); L26 callback (inline callback)(); L27 callback handlePopState(); L31 callback (inline callback)(); L34 callback (inline callback)(); L44 callback (inline callback)(k) |
| `components/layout/product-mega-menu-content.tsx` | TSX / React · 10,468 bytes · 238 lines | Reusable UI or feature component<br>imports: react, next/image, next/link, lucide-react<br>exports: LocationMegaMenu, ProjectMegaMenu<br>functions/methods (6): L122 function LocationMegaMenu(); L127 callback (inline callback)(category); L157 callback (inline callback)(item); L181 function ProjectMegaMenu(); L186 callback (inline callback)(category); L216 callback (inline callback)(item) |
| `components/layout/protected-route.tsx` | TSX / React · 1,497 bytes · 58 lines | Reusable UI or feature component<br>imports: react, next/navigation, lucide-react<br>exports: default export<br>functions/methods (3): L14 function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps); L19 callback (inline callback)(); L20 async callback checkAuth() |
| `components/layout/route-prefetcher.tsx` | TSX / React · 763 bytes · 35 lines | Reusable UI or feature component<br>imports: react, next/navigation<br>exports: default export<br>functions/methods (4): L15 function RoutePrefetcher(); L18 callback (inline callback)(); L20 callback prefetchRoutes(); L21 callback (inline callback)(route) |
| `components/location/connectivity-section.tsx` | TSX / React · 2,989 bytes · 87 lines | Reusable UI or feature component<br>imports: lucide-react, @/data/location-content<br>exports: default export<br>functions/methods (3): L26 function ConnectivitySection({ connectivity, locationName }: ConnectivitySectionProps); L45 callback (inline callback)(item); L54 function ConnectivityCard({ item }: { item: ConnectivityCardType }) |
| `components/location/faq-section.tsx` | TSX / React · 2,809 bytes · 87 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/utils, @/data/location-content<br>exports: default export<br>functions/methods (4): L13 function FAQSection({ faqs, locationName }: FAQSectionProps); L32 callback (inline callback)(faq, index); L55 function FAQItem({ faq }: { faq: FAQ }); L61 callback (inline callback)() |
| `components/location/featured-projects-section.tsx` | TSX / React · 4,975 bytes · 122 lines | Reusable UI or feature component<br>imports: lucide-react, @/data/location-content<br>exports: default export<br>functions/methods (4): L11 function FeaturedProjectsSection({ projects, locationName }: FeaturedProjectsSectionProps); L30 callback (inline callback)(project); L39 function ProjectCard({ project }: { project: FeaturedProject }); L72 callback (inline callback)(highlight) |
| `components/location/index.ts` | TypeScript · 686 bytes · 10 lines | Reusable UI or feature component<br>exports: LocationRichHero, LocationFilterPills, FeaturedProjectsSection, WhyPremiumSection, PriceTrendsSection, ConnectivitySection, NearbyInfrastructureSection, FAQSection, SectorBreakdownSection |
| `components/location/location-filter-pills.tsx` | TSX / React · 1,275 bytes · 42 lines | Reusable UI or feature component<br>imports: react, @/lib/utils<br>exports: default export<br>functions/methods (5): L11 function LocationFilterPills({ filters, onFilterChange }: FilterPillsProps); L14 callback toggleFilter(filter: string); L16 callback (inline callback)(f); L25 callback (inline callback)(filter); L28 callback (inline callback)() |
| `components/location/location-rich-hero.tsx` | TSX / React · 4,329 bytes · 113 lines | Reusable UI or feature component<br>imports: next/image, lucide-react, @/data/location-content<br>exports: default export<br>functions/methods (4): L13 function LocationRichHero({ content, propertyCount, backgroundImage }: LocationRichHeroProps); L64 callback (inline callback)(stat, index); L95 function getStatIcon(label: string); L103 function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) |
| `components/location/nearby-infrastructure-section.tsx` | TSX / React · 3,474 bytes · 96 lines | Reusable UI or feature component<br>imports: lucide-react, @/data/location-content<br>exports: default export<br>functions/methods (4): L37 function NearbyInfrastructureSection({ infrastructure, locationName }: NearbyInfrastructureSectionProps); L59 callback (inline callback)(item); L68 function CategoryCard({ item }: { item: NearbyInfrastructure }); L87 callback (inline callback)(name) |
| `components/location/price-trends-section.tsx` | TSX / React · 5,981 bytes · 136 lines | Reusable UI or feature component<br>imports: lucide-react, @/data/location-content, @/lib/utils<br>exports: default export<br>functions/methods (4): L13 function PriceTrendsSection({ trends, summaryStats, locationName }: PriceTrendsSectionProps); L32 callback (inline callback)(stat, index); L61 callback (inline callback)(trend, index); L117 function AppreciationBadge({ appreciation }: { appreciation: string }) |
| `components/location/sector-breakdown-section.tsx` | TSX / React · 1,849 bytes · 56 lines | Reusable UI or feature component<br>imports: lucide-react, @/data/location-content<br>exports: default export<br>functions/methods (3): L11 function SectorBreakdownSection({ sectors, locationName }: SectorBreakdownSectionProps); L32 callback (inline callback)(sector); L41 function SectorCard({ sector }: { sector: SectorBreakdown }) |
| `components/location/why-premium-section.tsx` | TSX / React · 2,914 bytes · 110 lines | Reusable UI or feature component<br>imports: lucide-react, @/data/location-content<br>exports: default export<br>functions/methods (3): L63 function WhyPremiumSection({ title, cards }: WhyPremiumSectionProps); L82 callback (inline callback)(card); L91 function FeatureCard({ card }: { card: WhyPremiumCard }) |
| `components/mobile/android-app-download-prompt.tsx` | TSX / React · 4,141 bytes · 107 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button, @/components/ui/dialog<br>exports: default export<br>functions/methods (7): L18 function isInstalledApp(); L29 function AndroidAppDownloadPrompt(); L32 callback (inline callback)(); L42 callback (inline callback)(); L43 callback (inline callback)(); L46 callback dismiss(); L58 callback (inline callback)(nextOpen) |
| `components/mobile/connectivity-recovery-controller.tsx` | TSX / React · 1,896 bytes · 52 lines | Reusable UI or feature component<br>imports: react, @/components/mobile/offline-connection-screen<br>exports: default export<br>functions/methods (10): L9 function isPaymentInProgress(); L13 async function healthCheckPasses(); L15 callback (inline callback)(); L28 function ConnectivityRecoveryController(); L31 async callback (inline callback)(); L35 callback (inline callback)(resolve); L40 callback (inline callback)(); L41 callback handleOnline(); L45 callback (inline callback)(); L51 callback (inline callback)() |
| `components/mobile/hide-in-ios-app.tsx` | TSX / React · 756 bytes · 21 lines | Reusable UI or feature component<br>imports: react, @/lib/median<br>exports: HideInIosApp, HideInNativeApp<br>functions/methods (2): L10 function HideInIosApp({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }); L17 function HideInNativeApp({ children }: { children: ReactNode }) |
| `components/mobile/median-app-header.tsx` | TSX / React · 7,314 bytes · 203 lines | Reusable UI or feature component<br>imports: react, next/image, next/link, lucide-react, @/components/i18n/language-toggle, @/components/mobile/median-notification-center, @/components/ui/profile-trigger, @/components/ui/dropdown-menu<br>exports: default export<br>functions/methods (11): L40 function getProfileItems(user: AppUser \| null); L79 function MedianAppHeader(); L84 callback (inline callback)(); L92 callback (inline callback)(response); L93 callback (inline callback)(data); L106 callback (inline callback)(); L107 callback (inline callback)(); L109 callback (inline callback)(); L112 async callback handleLogout(); L173 callback (inline callback)({ label, href, icon: Icon }); L184 callback (inline callback)() |
| `components/mobile/median-bridge.tsx` | TSX / React · 8,297 bytes · 229 lines | Reusable UI or feature component<br>imports: react<br>exports: default export<br>functions/methods (16): L66 function detectAppContext(); L94 function MedianBridge(); L95 callback (inline callback)(); L114 callback (inline callback)(); L135 callback (inline callback)(); L151 callback (inline callback)(); L161 callback (inline callback)(); L168 callback (inline callback)(); L173 callback (inline callback)(result); L181 callback (inline callback)(); L192 callback (inline callback)(); L198 callback (inline callback)(); L205 callback (inline callback)(); L210 callback (inline callback)(info); L214 callback (inline callback)(); L225 callback (inline callback)() |
| `components/mobile/median-home-page.tsx` | TSX / React · 9,112 bytes · 167 lines | Reusable UI or feature component<br>imports: next/link, lucide-react, react, @/lib/models, @/components/icons/property-category-icons, @/components/mobile/median-popular-locations, @/components/mobile/median-promo-carousel, @/components/mobile/median-property-feed<br>exports: default export<br>functions/methods (3): L40 function MedianHomePage({ activeCategory }: { activeCategory: LandType \| null }); L96 callback (inline callback)({ name, value, icon: Icon }); L150 callback (inline callback)({ title, description, href, icon: Icon }) |
| `components/mobile/median-notification-center.tsx` | TSX / React · 10,535 bytes · 227 lines | Reusable UI or feature component<br>imports: react, next/link, swr, @/lib/safe-internal-href, lucide-react<br>exports: default export<br>functions/methods (23): L24 async callback fetcher(url: string); L30 function getNotificationIcon(type: string); L37 function formatTimestamp(value: string); L42 function MedianNotificationCenter(); L47 callback (inline callback)(); L50 callback (inline callback)(response); L51 callback (inline callback)(data); L52 callback (inline callback)(); L53 callback (inline callback)(); L56 callback (inline callback)(); L58 callback dismissOutside(event: PointerEvent); L61 callback dismissEscape(event: KeyboardEvent); L66 callback (inline callback)(); L81 async callback markRead(id: string); L89 async callback markAllRead(); L106 callback (inline callback)(); L106 callback (inline callback)(value); L141 callback (inline callback)(); L153 callback (inline callback)(item); L167 callback (inline callback)(); L181 callback (inline callback)(item); L189 callback (inline callback)(); L210 callback (inline callback)() |
| `components/mobile/median-popular-locations.tsx` | TSX / React · 5,328 bytes · 112 lines | Reusable UI or feature component<br>imports: next/link, swr, lucide-react<br>exports: default export<br>functions/methods (5): L18 async callback fetcher(url: string); L28 function LocationSkeleton(); L31 callback (inline callback)(item); L38 function MedianPopularLocations(); L70 callback (inline callback)(location) |
| `components/mobile/median-promo-carousel.tsx` | TSX / React · 4,592 bytes · 102 lines | Reusable UI or feature component<br>imports: react, next/image, next/link, lucide-react, @/components/ui/button<br>exports: default export<br>functions/methods (12): L16 function MedianPromoCarousel(); L20 callback (inline callback)(); L23 callback (inline callback)(); L24 callback (inline callback)(current); L27 callback (inline callback)(); L35 callback (inline callback)(); L36 callback (inline callback)(); L37 callback (inline callback)(); L38 callback (inline callback)(event); L43 callback (inline callback)(slide, index); L87 callback (inline callback)(slide, index); L93 callback (inline callback)() |
| `components/mobile/median-property-feed.tsx` | TSX / React · 10,809 bytes · 344 lines | Reusable UI or feature component<br>imports: next/link, @/hooks/use-favorites, swr, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (7): L51 async callback fetcher(url: string); L61 function PropertyCard({ listing }: { listing: ListingSummary }); L84 callback toggleSaved(); L193 function PropertyCardSkeleton({ layout, }: { layout: "carousel" \| "grid" }); L220 function MedianPropertyFeed({ title, description, href, endpoint, emptyMessage, layout = "carousel", }: MedianPropertyFeedProps); L285 callback (inline callback)(item); L315 callback (inline callback)(listing) |
| `components/mobile/offline-connection-screen.tsx` | TSX / React · 5,224 bytes · 153 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button<br>exports: default export<br>functions/methods (12): L9 function getReturnPath(); L17 async function checkApplicationHealth(); L19 callback (inline callback)(); L34 function OfflineConnectionScreen({ active = true, overlay = false, onRecovered, }: { active?: boolean overlay?: boolean onRecovered?: () => void }); L50 async callback (inline callback)(manual = false); L88 callback (inline callback)(); L93 callback (inline callback)(); L104 callback onOnline(); L105 callback onOffline(); L110 callback onResume(); L118 callback (inline callback)(); L143 callback (inline callback)() |
| `components/mobile/onesignal-web-push.tsx` | TSX / React · 1,168 bytes · 34 lines | Reusable UI or feature component<br>imports: next/script, @/lib/median<br>exports: default export<br>functions/methods (1): L9 function OneSignalWebPush() |
| `components/mobile/pull-to-refresh.tsx` | TSX / React · 6,159 bytes · 171 lines | Reusable UI or feature component<br>imports: react, next/navigation, lucide-react<br>exports: default export<br>functions/methods (15): L20 function PullToRefresh(); L31 callback (inline callback)(); L37 callback (inline callback)(); L44 callback (inline callback)(); L47 callback (inline callback)(); L50 callback onFormTouchStart(event: TouchEvent); L60 callback onFormTouchMove(event: TouchEvent); L81 callback onFormTouchEnd(); L89 callback (inline callback)(); L97 callback (inline callback)(); L100 callback onTouchStart(e: TouchEvent); L110 callback onTouchMove(e: TouchEvent); L122 callback onTouchEnd(); L129 callback (inline callback)(); L139 callback (inline callback)() |
| `components/mobile/push-click-router.tsx` | TSX / React · 1,255 bytes · 33 lines | Reusable UI or feature component<br>imports: react, next/navigation, @/lib/median, @/lib/push-click<br>exports: default export<br>functions/methods (5): L15 function PushClickRouter(); L19 callback (inline callback)(); L22 callback onClick(event: unknown); L25 callback (inline callback)(oneSignal); L29 callback (inline callback)() |
| `components/mobile/push-identity-sync.tsx` | TSX / React · 2,374 bytes · 74 lines | Reusable UI or feature component<br>imports: react, swr, @/lib/median<br>exports: default export<br>functions/methods (9): L15 async callback fetchCurrentUserId(url: string); L24 function PushIdentitySync(); L32 callback (inline callback)(); L38 callback apply(login: (id: string) => void, logout: () => void); L49 callback (inline callback)(oneSignal); L51 callback (inline callback)(id); L52 callback (inline callback)(); L60 callback (inline callback)(); L70 callback (inline callback)() |
| `components/pricing/showcase-plans.tsx` | TSX / React · 3,563 bytes · 23 lines | Reusable UI or feature component<br>imports: swr, next/link, lucide-react, @/components/ui/button<br>exports: ShowcasePlans<br>functions/methods (5): L9 async callback fetcher(url: string); L11 function ShowcasePlans(); L18 callback (inline callback)(plan); L18 callback (inline callback)(_, index); L19 callback (inline callback)(item, index) |
| `components/property/brochure-download.tsx` | TSX / React · 1,584 bytes · 44 lines | Reusable UI or feature component<br>imports: lucide-react, @/components/ui/button<br>exports: BrochureDownload<br>functions/methods (1): L11 function BrochureDownload({ brochureUrl, propertyName }: BrochureDownloadProps) |
| `components/property/compare-toggle.tsx` | TSX / React · 1,714 bytes · 59 lines | Reusable UI or feature component<br>imports: lucide-react, sonner, @/lib/utils, @/hooks/use-compare, @/lib/property-compare<br>exports: default export<br>functions/methods (2): L18 function CompareToggle({ propertyId, propertyName, className, showLabel = false, ghost = false, }: CompareToggleProps); L29 function handleClick(event: React.MouseEvent) |
| `components/property/compare-tray.tsx` | TSX / React · 1,456 bytes · 40 lines | Reusable UI or feature component<br>imports: next/link, next/navigation, lucide-react, @/components/ui/button, @/hooks/use-compare, @/lib/property-compare<br>exports: default export<br>functions/methods (1): L10 function CompareTray() |
| `components/property/compare-view.tsx` | TSX / React · 8,594 bytes · 209 lines | Reusable UI or feature component<br>imports: react, next/image, next/link, next/navigation, swr, lucide-react, sonner, @/components/ui/button, @/hooks/use-compare, @/lib/property-compare<br>exports: default export<br>functions/methods (13): L27 async function fetchCompare(url: string); L33 function CompareContent(); L46 callback (inline callback)(); L50 function removeProperty(id: string); L51 callback (inline callback)(existing); L56 async function share(); L70 function clearAll(); L116 callback (inline callback)(); L139 callback (inline callback)(property); L156 callback (inline callback)(); L168 callback (inline callback)(row); L173 callback (inline callback)(value, index); L203 function CompareView() |
| `components/property/developer-projects.tsx` | TSX / React · 9,317 bytes · 250 lines | Reusable UI or feature component<br>imports: react, next/link, lucide-react, @/lib/utils, @/components/ui/button<br>exports: DeveloperProjects<br>functions/methods (5): L39 function DeveloperProjects({ developerId, developerSlug, developerName, excludePropertyId }: DeveloperProjectsProps); L49 callback (inline callback)(); L50 async callback loadDeveloperProjects(); L116 callback (inline callback)(i); L193 callback (inline callback)(project) |
| `components/property/enquiry-form.tsx` | TSX / React · 13,362 bytes · 295 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button, @/lib/utils, @/lib/notify, @/components/property/phone-verification<br>exports: EnquiryForm<br>functions/methods (21): L16 function EnquiryForm({ propertyId, propertyName, propertySlug }: EnquiryFormProps); L29 async callback handleSubmit(e: React.FormEvent); L94 callback (inline callback)(); L195 callback (inline callback)(e); L195 callback (inline callback)(prev); L196 callback (inline callback)(); L197 callback (inline callback)(); L208 callback (inline callback)(phone); L208 callback (inline callback)(prev); L209 callback (inline callback)(token); L210 callback (inline callback)(); L212 callback (inline callback)(); L213 callback (inline callback)(); L231 callback (inline callback)(e); L231 callback (inline callback)(prev); L232 callback (inline callback)(); L233 callback (inline callback)(); L254 callback (inline callback)(e); L254 callback (inline callback)(prev); L255 callback (inline callback)(); L256 callback (inline callback)() |
| `components/property/floor-plan-tabs.tsx` | TSX / React · 18,188 bytes · 475 lines | Reusable UI or feature component<br>imports: react, react-dom, lucide-react, next/image, @/lib/utils<br>exports: FloorPlanTabs<br>functions/methods (43): L21 function FloorPlanTabs({ floorPlans, configurations, units }: FloorPlanTabsProps); L29 callback (inline callback)(); L34 callback formatBHKLabel(type: string); L46 callback (inline callback)(unit); L56 callback (inline callback)(config); L57 callback (inline callback)(p); L66 callback (inline callback)(plan); L68 callback (inline callback)(p); L77 callback (inline callback)(e: KeyboardEvent); L84 callback (inline callback)(prev); L87 callback (inline callback)(prev); L90 callback (inline callback)(prev); L92 callback (inline callback)(prev); L98 callback (inline callback)(); L100 callback (inline callback)(); L104 callback (inline callback)(); L110 callback (inline callback)(); L115 callback openLightbox(index: number); L121 callback closeLightbox(); L126 callback nextImage(e?: React.MouseEvent); L128 callback (inline callback)(prev); L132 callback prevImage(e?: React.MouseEvent); L134 callback (inline callback)(prev); L138 callback zoomIn(e?: React.MouseEvent); L140 callback (inline callback)(prev); L143 callback zoomOut(e?: React.MouseEvent); L145 callback (inline callback)(prev); L148 callback resetZoom(e?: React.MouseEvent); L173 callback (inline callback)(e); L235 callback (inline callback)(e); L286 callback (inline callback)(e); L302 callback (inline callback)(plan, index); L305 callback (inline callback)(e); L366 callback (inline callback)(plan, index); L369 callback (inline callback)(); L386 callback (inline callback)(); L404 callback (inline callback)(e); L419 callback (inline callback)(e); L421 callback (inline callback)(prev); L428 callback (inline callback)(e); L430 callback (inline callback)(prev); L452 callback (inline callback)(_, index); L455 callback (inline callback)() |
| `components/property/hero-banner.tsx` | TSX / React · 5,622 bytes · 140 lines | Reusable UI or feature component<br>imports: lucide-react, @/lib/utils<br>exports: HeroBanner<br>functions/methods (2): L41 function HeroBanner({ property }: HeroBannerProps); L43 callback formatPrice(price: number) |
| `components/property/index.ts` | TypeScript · 533 bytes · 10 lines | Reusable UI or feature component<br>exports: HeroBanner, ProjectHighlights, UnitsSection, FloorPlanTabs, LocationConnectivity, DeveloperProjects, PropertyFaq, EnquiryForm, BrochureDownload, OfficeSpaceDetails |
| `components/property/listing-under-review.tsx` | TSX / React · 1,383 bytes · 34 lines | Reusable UI or feature component<br>imports: next/link, lucide-react, @/components/layout/header, @/components/layout/footer<br>exports: default export<br>functions/methods (1): L6 function ListingUnderReview() |
| `components/property/location-connectivity.tsx` | TSX / React · 13,525 bytes · 274 lines | Reusable UI or feature component<br>imports: lucide-react, @/components/ui/button, @/lib/utils<br>exports: LocationConnectivity<br>functions/methods (8): L78 function getIconAndColor(type: string, name: string); L82 callback isExactWordMatch(text: string, keywords: string[]); L83 callback (inline callback)(keyword); L147 function LocationConnectivity({ connectivity, nearby, googleMapLink, address, city, state }: LocationConnectivityProps); L158 callback (inline callback)(item); L163 callback (inline callback)(item); L190 callback (inline callback)(item, index); L192 callback (inline callback)(l) |
| `components/property/location-hero.tsx` | TSX / React · 4,111 bytes · 119 lines | Reusable UI or feature component<br>imports: next/image, lucide-react<br>exports: default export<br>functions/methods (3): L13 function LocationHero({ name, description, featured_image, propertyCount, }: LocationHeroProps); L20 callback getImageUrl(); L51 callback (inline callback)(e) |
| `components/property/luxury-property-card.tsx` | TSX / React · 7,402 bytes · 204 lines | Reusable UI or feature component<br>imports: next/image, next/link, lucide-react, @/lib/utils, @/components/ui/whatsapp-button<br>exports: default export<br>functions/methods (4): L33 function LuxuryPropertyCard({ _id, property_name, slug = _id, main_thumbnail, address, city, bedrooms, bathrooms, carpet_area, super_area, area_sqft, lowest_price, max_p…; L59 callback getImageUrl(); L75 callback getStatusBadge(); L96 callback (inline callback)(e) |
| `components/property/master-plan-section.tsx` | TSX / React · 13,048 bytes · 394 lines | Reusable UI or feature component<br>imports: react, react-dom, lucide-react, next/image, @/lib/utils<br>exports: MasterPlanSection<br>functions/methods (21): L14 function MasterPlanSection({ masterPlan, propertyName }: MasterPlanSectionProps); L20 callback (inline callback)(); L25 callback (inline callback)(e: KeyboardEvent); L31 callback (inline callback)(prev); L33 callback (inline callback)(prev); L39 callback (inline callback)(); L41 callback (inline callback)(); L45 callback (inline callback)(); L51 callback (inline callback)(); L56 callback openLightbox(); L61 callback closeLightbox(); L66 callback zoomInHandler(e?: React.MouseEvent); L68 callback (inline callback)(prev); L71 callback zoomOutHandler(e?: React.MouseEvent); L73 callback (inline callback)(prev); L76 callback resetZoom(e?: React.MouseEvent); L114 callback (inline callback)(e); L237 callback (inline callback)(e); L274 callback (inline callback)(e); L294 callback (inline callback)(e); L354 callback (inline callback)(e) |
| `components/property/office-space-detail-client.tsx` | TSX / React · 38,419 bytes · 881 lines | Reusable UI or feature component<br>imports: react, react-dom, lucide-react, @/components/ui/button, next/link, @/lib/utils, @/hooks/use-recently-viewed, @/components/property/hero-banner, @/components/property/location-connectivity, @/components/property/property-faq<br>exports: OfficeSpaceDetailClient<br>functions/methods (29): L90 function OfficeSpaceDetailClient({ property, developer }: OfficeSpaceDetailClientProps); L96 callback (inline callback)(); L98 callback (inline callback)(); L102 callback (inline callback)(); L113 callback (inline callback)(); L131 callback nextImage(); L131 callback (inline callback)(prev); L132 callback prevImage(); L132 callback (inline callback)(prev); L152 callback (inline callback)(stat); L191 callback (inline callback)(_, idx); L194 callback (inline callback)(); L205 callback (inline callback)(); L261 callback (inline callback)(stat, idx); L325 callback (inline callback)(); L401 callback (inline callback)(config: any, idx: number); L464 callback (inline callback)(amenity: string, idx: number); L657 callback (inline callback)(); L660 callback (inline callback)(e); L673 callback (inline callback)(e); L683 callback (inline callback)(e); L698 callback (inline callback)(e); L714 function CompactEnquiryForm({ propertyId, propertyName, propertySlug }: { propertyId?: string propertyName?: string propertySlug?: string }); L731 async callback handleSubmit(e: React.FormEvent); L778 callback (inline callback)(); L806 callback (inline callback)(e); L822 callback (inline callback)(e); L837 callback (inline callback)(e); L847 callback (inline callback)(e) |
| `components/property/office-space-details.tsx` | TSX / React · 21,209 bytes · 500 lines | Reusable UI or feature component<br>imports: lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (3): L130 function OfficeSpaceDetails({ officeSpace, commercialLease, className }: OfficeSpaceDetailsProps); L304 callback (inline callback)(config, index); L369 callback (inline callback)(amenity, index) |
| `components/property/phone-verification.tsx` | TSX / React · 10,213 bytes · 295 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/input-otp, @/lib/utils, @/lib/notify<br>exports: PhoneVerification<br>functions/methods (12): L24 function PhoneVerification({ phone, onPhoneChange, onVerified, onUnverified, focused, onFocus, onBlur, required = true, }: PhoneVerificationProps); L45 callback (inline callback)(); L46 callback (inline callback)(); L51 callback startCooldown(seconds: number); L54 callback (inline callback)(); L55 callback (inline callback)(c); L65 async callback handleSend(); L101 async callback handleVerify(value?: string); L134 callback handleEditPhone(); L174 callback (inline callback)(e); L250 callback (inline callback)(val); L269 callback (inline callback)() |
| `components/property/project-highlights.tsx` | TSX / React · 4,230 bytes · 97 lines | Reusable UI or feature component<br>imports: lucide-react, @/lib/utils<br>exports: ProjectHighlights<br>functions/methods (3): L10 function ProjectHighlights({ highlights }: ProjectHighlightsProps); L14 callback getHighlightIcon(index: number); L39 callback (inline callback)(highlight, index) |
| `components/property/property-card.tsx` | TSX / React · 4,091 bytes · 107 lines | Reusable UI or feature component<br>imports: next/link, next/image, lucide-react, @/components/ui/badge, @/lib/utils, @/components/ui/whatsapp-button, @/components/property/compare-toggle<br>exports: default export<br>functions/methods (1): L32 function PropertyCard({ property }: PropertyCardProps) |
| `components/property/property-detail-client.tsx` | TSX / React · 36,488 bytes · 855 lines | Reusable UI or feature component<br>imports: react, react-dom, lucide-react, @/components/ui/button, next/link, @/lib/utils, @/hooks/use-recently-viewed, @/components/ui/whatsapp-button, @/components/enquiry/verified-enquiry-form, @/components/property/compare-toggle, @/components/site-visits/book-visit-dialog, @/components/property/hero-banner<br>exports: PropertyDetailClient<br>functions/methods (30): L94 function PropertyDetailClient({ property, developer, propertyTypeSlug = "agricultural", propertyTypeDisplayName = "Agricultural Land", }: PropertyDetailClientProps); L108 callback (inline callback)(); L111 callback (inline callback)(); L115 callback (inline callback)(); L121 callback (inline callback)(); L141 callback nextImage(); L141 callback (inline callback)(prev); L142 callback prevImage(); L142 callback (inline callback)(prev); L229 callback (inline callback)(s); L241 callback (inline callback)(f); L299 callback (inline callback)(); L355 callback (inline callback)(spec, idx); L387 callback (inline callback)(f); L411 callback (inline callback)(); L456 callback (inline callback)(img: string, idx: number); L459 callback (inline callback)(); L480 callback (inline callback)(); L593 callback (inline callback)(); L678 callback (inline callback)(); L681 callback (inline callback)(e); L694 callback (inline callback)(e); L704 callback (inline callback)(e); L719 callback (inline callback)(e); L739 callback (inline callback)(); L743 callback (inline callback)(e); L746 callback (inline callback)(); L783 function PropertyDocuments({ onUnlock }: { onUnlock: () => void }); L794 callback (inline callback)(doc); L833 function CompactEnquiryForm({ propertyId, propertyName, }: { propertyId?: string propertyName?: string propertySlug?: string }) |
| `components/property/property-faq.tsx` | TSX / React · 3,862 bytes · 103 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/utils<br>exports: PropertyFaq<br>functions/methods (4): L16 function PropertyFaq({ faqs }: PropertyFaqProps); L21 callback toggleFaq(index: number); L41 callback (inline callback)(faq, index); L53 callback (inline callback)() |
| `components/property/property-reviews.tsx` | TSX / React · 6,271 bytes · 48 lines | Reusable UI or feature component<br>imports: react, swr, lucide-react, @/components/ui/button, @/components/ui/input, @/components/ui/label, @/components/ui/textarea<br>exports: PropertyReviews<br>functions/methods (11): L14 function PropertyReviews({ propertyId }: { propertyId: string }); L15 async callback (inline callback)(url: string); L25 async function submit(event: React.FormEvent<HTMLFormElement>); L33 async function action(reviewId: string, kind: "helpful" \| "report"); L44 callback (inline callback)(event); L44 callback (inline callback)(event); L44 callback (inline callback)(event); L46 callback (inline callback)(review); L46 callback (inline callback)(_, index); L46 callback (inline callback)(); L46 callback (inline callback)() |
| `components/property/property-skeleton.tsx` | TSX / React · 540 bytes · 16 lines | Reusable UI or feature component<br>exports: PropertySkeleton<br>functions/methods (1): L1 function PropertySkeleton() |
| `components/property/report-content-dialog.tsx` | TSX / React · 4,491 bytes · 136 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button, @/components/ui/label, @/components/ui/textarea, @/components/ui/radio-group, @/components/ui/dialog<br>exports: ReportContentDialog<br>functions/methods (8): L34 function ReportContentDialog({ targetType, targetId, label = "listing" }: ReportContentDialogProps); L40 callback reset(); L46 async callback submit(); L65 callback (inline callback)(next); L89 callback (inline callback)(); L99 callback (inline callback)(r); L114 callback (inline callback)(e); L124 callback (inline callback)() |
| `components/property/special-section.tsx` | TSX / React · 1,828 bytes · 67 lines | Reusable UI or feature component<br>imports: lucide-react<br>exports: SpecialSection, SpecialSectionsRenderer<br>functions/methods (4): L15 function SpecialSection({ section }: SpecialSectionProps); L55 function SpecialSectionsRenderer({ sections, position }: SpecialSectionsRendererProps); L56 callback (inline callback)(s); L62 callback (inline callback)(section) |
| `components/property/units-section.tsx` | TSX / React · 8,191 bytes · 180 lines | Reusable UI or feature component<br>imports: lucide-react, @/lib/utils<br>exports: UnitsSection<br>functions/methods (4): L26 function UnitsSection({ units, configurations }: UnitsSectionProps); L30 callback (inline callback)(c); L43 callback (inline callback)(u); L84 callback (inline callback)(unit, index) |
| `components/property/verification-badge.tsx` | TSX / React · 2,320 bytes · 62 lines | Reusable UI or feature component<br>imports: lucide-react, @/lib/utils, @/lib/land-records<br>exports: VerificationBadge<br>functions/methods (1): L13 function VerificationBadge({ verification, documentsAvailable, className, }: { verification?: PublicVerification \| null documentsAvailable?: boolean className?: string }) |
| `components/property/verification-scorecard.tsx` | TSX / React · 4,434 bytes · 119 lines | Reusable UI or feature component<br>imports: lucide-react, @/lib/utils<br>exports: VerificationScorecard<br>functions/methods (4): L50 function VerificationScorecard({ className }: VerificationScorecardProps); L67 callback (inline callback)(area); L82 callback (inline callback)(check); L101 callback (inline callback)(layer) |
| `components/rera/rera-status-badge.tsx` | TSX / React · 1,280 bytes · 42 lines | Reusable UI or feature component<br>imports: lucide-react, @/lib/models<br>exports: RERA_STATUS_STYLES, default export<br>functions/methods (1): L25 function ReraStatusBadge({ status, className = "", }: { status: ReraRequestStatus className?: string }) |
| `components/search/search-content.tsx` | TSX / React · 11,244 bytes · 247 lines | Reusable UI or feature component<br>imports: react, next/navigation, next/link, lucide-react, @/components/ui/button, @/lib/utils<br>exports: default export<br>functions/methods (21): L10 function SearchContent(); L27 callback (inline callback)(); L28 async callback loadData(); L64 callback handleFilterChange(key: string, value: string); L65 callback (inline callback)(prev); L86 callback (inline callback)(e); L90 callback (inline callback)(state); L101 callback (inline callback)(e); L105 callback (inline callback)(category); L117 callback (inline callback)(e); L121 callback (inline callback)(developer); L133 callback (inline callback)(e); L136 callback (inline callback)(); L141 callback (inline callback)(b); L152 callback (inline callback)(e); L162 callback (inline callback)(e); L180 callback (inline callback)(property); L232 callback (inline callback)(); L232 callback (inline callback)(p); L238 callback (inline callback)(); L238 callback (inline callback)(p) |
| `components/sections/advanced-search.tsx` | TSX / React · 36,083 bytes · 780 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button, next/navigation, next/link, @/lib/utils, @/hooks/use-voice-search, @/hooks/use-geolocation, @/components/i18n/language-provider<br>exports: default export<br>functions/methods (57): L44 callback (inline callback)(range); L83 function isNearMeQuery(query: string); L84 callback (inline callback)(pattern); L122 function AdvancedSearch(); L154 async callback (inline callback)(query: string, location?: GeoLocation \| null); L185 async callback (inline callback)(text: string); L203 callback (inline callback)(); L212 callback (inline callback)(); L222 callback (inline callback)(); L234 callback (inline callback)(); L235 callback (inline callback)(); L246 callback (inline callback)(); L248 callback (inline callback)(); L249 callback (inline callback)(); L251 callback (inline callback)(); L253 callback (inline callback)(); L254 callback (inline callback)(); L256 callback (inline callback)(); L260 callback (inline callback)(); L268 callback (inline callback)(); L274 callback (inline callback)(); L284 callback (inline callback)(prev); L289 callback (inline callback)(); L293 callback (inline callback)(); L296 async callback fetchProperties(); L314 callback (inline callback)(); L315 callback handleClickOutside(event: MouseEvent); L322 callback (inline callback)(); L325 callback (inline callback)(); L335 callback (inline callback)(p); L336 callback (inline callback)(p); L337 callback (inline callback)(p); L341 callback (inline callback)(item); L342 callback (inline callback)(item, index, self); L348 callback buildSearchUrl(term: string); L355 callback handleSearch(); L363 callback handleSuggestionClick(suggestion: string); L371 callback handleVoiceResultClick(property: any); L377 callback closeVoiceResults(); L384 callback getLocationBadge(source: string); L437 callback (inline callback)(e); L442 callback (inline callback)(); L443 callback (inline callback)(e); L485 callback (inline callback)(suggestion, index); L488 callback (inline callback)(); L593 callback (inline callback)(loc, i); L598 callback (inline callback)(type, i); L617 callback (inline callback)(st, i); L622 callback (inline callback)(dev, i); L627 callback (inline callback)(sector, i); L632 callback (inline callback)(amenity, i); L637 callback (inline callback)(type, i); L643 callback (inline callback)(landmark, i); L661 callback (inline callback)(property); L664 callback (inline callback)(); L753 callback (inline callback)(e); L757 callback (inline callback)(state) |
| `components/sections/banner-image.tsx` | TSX / React · 4,620 bytes · 84 lines | Reusable UI or feature component<br>imports: react, next/image, lucide-react<br>exports: default export<br>functions/methods (1): L11 function BannerImage({ children }: { children?: ReactNode }) |
| `components/sections/banner-slider.tsx` | TSX / React · 10,157 bytes · 278 lines | Reusable UI or feature component<br>imports: react, next/image, next/link, @/lib/utils, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (25): L62 function FirstSlideStatic(); L87 function SlideContent({ slide, active }: { slide: (typeof slides)[0]; active: boolean }); L136 callback SlideImage({ slide, index, isActive, shouldLoad, }: { slide: (typeof slides)[0] index: number isActive: boolean shouldLoad: boolean }); L175 function BannerSlider(); L182 callback (inline callback)(); L184 callback (inline callback)(); L185 callback (inline callback)(); L186 callback (inline callback)(prev); L190 callback (inline callback)(); L191 callback markHydrated(); L192 callback (inline callback)(); L199 callback (inline callback)(); L202 callback (inline callback)(); L206 callback (inline callback)(); L210 callback (inline callback)(); L215 callback (inline callback)(); L219 callback (inline callback)(); L220 callback (inline callback)(prev); L223 callback (inline callback)(); L228 callback (inline callback)(); L230 callback (inline callback)(prev); L240 callback (inline callback)(slide, index); L262 callback (inline callback)(slide, index); L265 callback (inline callback)(); L265 callback (inline callback)() |
| `components/sections/categories.tsx` | TSX / React · 1,548 bytes · 39 lines | Reusable UI or feature component<br>imports: next/link, lucide-react<br>exports: default export<br>functions/methods (2): L11 function Categories(); L21 callback (inline callback)(category) |
| `components/sections/category-chips.tsx` | TSX / React · 2,305 bytes · 51 lines | Reusable UI or feature component<br>imports: next/link, lucide-react<br>exports: default export<br>functions/methods (2): L14 function CategoryChips(); L34 callback (inline callback)({ name, icon: Icon, href }) |
| `components/sections/category-section.tsx` | TSX / React · 2,634 bytes · 77 lines | Reusable UI or feature component<br>imports: react, next/link, @/components/ui/button, @/components/property/property-card, @/components/property/property-skeleton, lucide-react<br>exports: default export<br>functions/methods (5): L20 function CategorySection({ title, category, icon, limit = 4, description }: CategorySectionProps); L24 callback (inline callback)(); L25 async callback fetchProperties(); L54 callback (inline callback)(_, i); L59 callback (inline callback)(property) |
| `components/sections/cta.tsx` | TSX / React · 3,128 bytes · 73 lines | Reusable UI or feature component<br>imports: next/link, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (2): L5 function CTA(); L63 callback (inline callback)(item) |
| `components/sections/dynamic-sections.tsx` | TSX / React · 11,025 bytes · 312 lines | Reusable UI or feature component<br>imports: react, next/link, next/image, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (19): L35 function PropertyCardEnhanced({ property, index }: { property: Property; index: number }); L41 callback getImageUrl(); L71 callback (inline callback)(); L72 callback (inline callback)(); L87 callback (inline callback)(); L114 callback (inline callback)(e); L178 function DynamicSections(); L184 callback (inline callback)(); L185 async callback fetchSections(); L202 callback (inline callback)(); L204 callback (inline callback)(entries); L205 callback (inline callback)(entry); L207 callback (inline callback)(prev); L214 callback (inline callback)(ref); L218 callback (inline callback)(); L226 callback (inline callback)(i); L243 callback (inline callback)(section, sectionIndex); L247 callback (inline callback)(el); L291 callback (inline callback)(property, index) |
| `components/sections/faqs.tsx` | TSX / React · 13,644 bytes · 305 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (6): L190 function FAQs(); L193 callback toggle(id: number); L194 callback (inline callback)(prev); L216 callback (inline callback)(faq, index); L221 callback (inline callback)(); L272 callback (inline callback)(point) |
| `components/sections/farm-testimonials.tsx` | TSX / React · 3,621 bytes · 96 lines | Reusable UI or feature component<br>imports: next/image, lucide-react<br>exports: default export<br>functions/methods (3): L41 function FarmTestimonials(); L58 callback (inline callback)(testimonial, index); L65 callback (inline callback)(_, i) |
| `components/sections/featured-developers.tsx` | TSX / React · 7,310 bytes · 217 lines | Reusable UI or feature component<br>imports: react, next/link, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (10): L16 function FeaturedDevelopers(); L20 callback (inline callback)(); L21 async callback fetchDevelopers(); L27 callback (inline callback)(dev: Developer); L28 callback (inline callback)(a: Developer, b: Developer); L51 callback (inline callback)(_, i); L70 callback duplicateRow(row: Developer[]); L148 function MarqueeRow({ developers, direction }: { developers: Developer[] direction: "left" \| "right" }); L164 callback (inline callback)(developer, index); L173 function DeveloperCard({ developer }: { developer: Developer }) |
| `components/sections/featured-listings.tsx` | TSX / React · 5,707 bytes · 136 lines | Reusable UI or feature component<br>imports: react, next/link, @/components/ui/button, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (6): L9 function FeaturedListings(); L13 callback (inline callback)(); L14 async callback fetchProperties(); L36 callback (inline callback)(_, i); L60 callback (inline callback)(property); L69 callback (inline callback)(e) |
| `components/sections/featured-office-spaces.tsx` | TSX / React · 15,690 bytes · 450 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/utils, next/link<br>exports: default export<br>functions/methods (10): L89 callback OfficeSpaceCard({ space, index, }: { space: typeof OFFICE_SPACES[0] index: number }); L103 callback (inline callback)(); L105 callback (inline callback)([entry]); L118 callback (inline callback)(); L122 callback (inline callback)(e: React.MouseEvent<HTMLDivElement>); L144 callback (inline callback)(); L163 callback (inline callback)(); L298 callback (inline callback)(feature, i); L384 function FeaturedOfficeSpaces(); L438 callback (inline callback)(space, index) |
| `components/sections/featured-video-properties.tsx` | TSX / React · 10,106 bytes · 301 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/utils, next/link<br>exports: default export<br>functions/methods (8): L63 callback PropertyVideoCard({ property, index }: { property: typeof FEATURED_PROPERTIES[0]; index: number }); L70 callback (inline callback)(); L72 callback (inline callback)([entry]); L85 callback (inline callback)(); L100 callback (inline callback)(); L101 callback (inline callback)(); L254 function FeaturedVideoProperties(); L294 callback (inline callback)(property, index) |
| `components/sections/handpicked-selections.tsx` | TSX / React · 2,465 bytes · 69 lines | Reusable UI or feature component<br>imports: react, next/link, @/components/ui/button, @/components/property/property-card, @/components/property/property-skeleton, lucide-react<br>exports: default export<br>functions/methods (5): L14 function HandpickedSelections({ limit = 4 }: HandpickedSelectionsProps); L18 callback (inline callback)(); L19 async callback fetchProperties(); L48 callback (inline callback)(_, i); L53 callback (inline callback)(property) |
| `components/sections/hero.tsx` | TSX / React · 4,020 bytes · 80 lines | Reusable UI or feature component<br>imports: @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (1): L4 function Hero() |
| `components/sections/how-it-works.tsx` | TSX / React · 1,474 bytes · 35 lines | Reusable UI or feature component<br>exports: default export<br>functions/methods (2): L8 function HowItWorks(); L18 callback (inline callback)(step, idx) |
| `components/sections/investment-opportunities.tsx` | TSX / React · 6,041 bytes · 148 lines | Reusable UI or feature component<br>imports: next/link, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (3): L66 function InvestmentOpportunities(); L81 callback (inline callback)(opportunity, index); L122 callback (inline callback)(feature) |
| `components/sections/land-types-browse.tsx` | TSX / React · 6,064 bytes · 150 lines | Reusable UI or feature component<br>imports: next/image, next/link, lucide-react<br>exports: default export<br>functions/methods (3): L73 function LandTypesBrowse(); L95 callback (inline callback)(type, index); L132 callback (inline callback)([label, href]) |
| `components/sections/list-your-land.tsx` | TSX / React · 4,209 bytes · 102 lines | Reusable UI or feature component<br>imports: next/link, @/components/ui/button, lucide-react, ./youtube-facade<br>exports: default export<br>functions/methods (2): L6 function ListYourLandGuide(); L59 callback (inline callback)(step, index) |
| `components/sections/luxury-showcase.tsx` | TSX / React · 6,462 bytes · 155 lines | Reusable UI or feature component<br>imports: next/link, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (2): L39 function LuxuryShowcase(); L99 callback (inline callback)(property) |
| `components/sections/new-properties.tsx` | TSX / React · 9,596 bytes · 189 lines | Reusable UI or feature component<br>imports: react, next/link, @/components/ui/button, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (17): L9 function NewProperties(); L17 callback scrollListings(direction: "next" \| "previous"); L34 callback (inline callback)(); L35 async callback fetchProperties(); L41 callback (inline callback)(property: any); L51 callback (inline callback)(); L53 callback (inline callback)(); L54 callback (inline callback)(); L66 callback (inline callback)(_, i); L92 callback (inline callback)(); L100 callback (inline callback)(); L114 callback (inline callback)(); L115 callback (inline callback)(); L116 callback (inline callback)(); L117 callback (inline callback)(); L121 callback (inline callback)(property); L130 callback (inline callback)(e) |
| `components/sections/popular-locations.tsx` | TSX / React · 2,542 bytes · 55 lines | Reusable UI or feature component<br>imports: next/link, lucide-react<br>exports: default export<br>functions/methods (2): L19 function PopularLocations(); L34 callback (inline callback)(loc) |
| `components/sections/popular-regions.tsx` | TSX / React · 6,533 bytes · 151 lines | Reusable UI or feature component<br>imports: next/image, next/link, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (3): L66 function PopularRegions(); L86 callback (inline callback)(region); L119 callback (inline callback)(city) |
| `components/sections/popular-states.tsx` | TSX / React · 3,456 bytes · 94 lines | Reusable UI or feature component<br>imports: next/link, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (2): L43 function PopularStates(); L61 callback (inline callback)(state) |
| `components/sections/promo-banners.tsx` | TSX / React · 6,937 bytes · 186 lines | Reusable UI or feature component<br>imports: react, next/link, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (13): L44 function PromoBanners(); L48 callback (inline callback)(); L51 callback (inline callback)(); L52 callback (inline callback)(prev); L55 callback (inline callback)(); L63 callback (inline callback)(banner, index); L74 callback (inline callback)(); L75 callback (inline callback)(); L118 callback (inline callback)(); L119 callback (inline callback)(); L121 callback (inline callback)(banner, index); L171 callback (inline callback)(_, index); L174 callback (inline callback)() |
| `components/sections/property-types.tsx` | TSX / React · 2,911 bytes · 83 lines | Reusable UI or feature component<br>imports: next/link, lucide-react<br>exports: default export<br>functions/methods (2): L39 function PropertyTypes(); L51 callback (inline callback)(type) |
| `components/sections/recently-viewed.tsx` | TSX / React · 3,703 bytes · 94 lines | Reusable UI or feature component<br>imports: @/hooks/use-recently-viewed, lucide-react, next/link, next/image, @/components/ui/button<br>exports: default export<br>functions/methods (2): L9 function RecentlyViewed(); L42 callback (inline callback)(item) |
| `components/sections/recommended-properties.tsx` | TSX / React · 7,483 bytes · 172 lines | Reusable UI or feature component<br>imports: react, next/link, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (5): L21 function RecommendedProperties(); L25 callback (inline callback)(); L26 async callback fetchProperties(); L65 callback (inline callback)(property); L75 callback (inline callback)(e) |
| `components/sections/recommended-property.tsx` | TSX / React · 8,518 bytes · 172 lines | Reusable UI or feature component<br>imports: react, next/link, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (5): L27 function RecommendedProperty(); L31 callback (inline callback)(); L32 async callback fetchProperties(); L56 callback (inline callback)(_, i); L80 callback (inline callback)(property, index) |
| `components/sections/search-map-promo.tsx` | TSX / React · 8,463 bytes · 131 lines | Reusable UI or feature component<br>imports: next/link, @/components/ui/button, lucide-react<br>exports: default export<br>functions/methods (1): L5 function SearchMapPromo() |
| `components/sections/seller-roadblocks.tsx` | TSX / React · 2,004 bytes · 25 lines | Reusable UI or feature component<br>imports: next/link, lucide-react, @/components/ui/button<br>exports: default export<br>functions/methods (1): L5 function SellerRoadblocks() |
| `components/sections/services.tsx` | TSX / React · 2,244 bytes · 67 lines | Reusable UI or feature component<br>imports: @/components/ui/card<br>exports: default export<br>functions/methods (2): L36 function Services(); L48 callback (inline callback)(service, index) |
| `components/sections/state-documents.tsx` | TSX / React · 12,146 bytes · 250 lines | Reusable UI or feature component<br>imports: react, next/link, lucide-react<br>exports: default export<br>functions/methods (6): L110 function StateDocuments(); L112 callback (inline callback)(s); L138 callback (inline callback)(s); L145 callback (inline callback)(); L182 callback (inline callback)(doc, i); L218 callback (inline callback)(doc) |
| `components/sections/state-portal-finder.tsx` | TSX / React · 7,011 bytes · 147 lines | Reusable UI or feature component<br>imports: react, lucide-react<br>exports: default export<br>functions/methods (7): L65 function StatePortalFinder(); L69 callback (inline callback)(); L69 callback (inline callback)(state); L93 callback (inline callback)(event); L96 callback (inline callback)(state); L104 callback (inline callback)(event); L107 callback (inline callback)(task) |
| `components/sections/stats-bar.tsx` | TSX / React · 1,798 bytes · 63 lines | Reusable UI or feature component<br>imports: lucide-react<br>exports: default export<br>functions/methods (2): L30 function StatsBar(); L35 callback (inline callback)(stat) |
| `components/sections/testimonials.tsx` | TSX / React · 6,675 bytes · 162 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button<br>exports: default export<br>functions/methods (10): L42 function Testimonials(); L45 callback nextTestimonial(); L46 callback (inline callback)(prev); L49 callback prevTestimonial(); L50 callback (inline callback)(prev); L80 callback (inline callback)(_, i); L127 callback (inline callback)(_, index); L130 callback (inline callback)(); L146 callback (inline callback)(t, index); L149 callback (inline callback)() |
| `components/sections/trending-land-properties.tsx` | TSX / React · 7,054 bytes · 154 lines | Reusable UI or feature component<br>imports: react, next/link, @/components/ui/button, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (6): L9 function TrendingLandProperties(); L13 callback (inline callback)(); L14 async callback fetchProperties(); L36 callback (inline callback)(_, i); L62 callback (inline callback)(property); L72 callback (inline callback)(e) |
| `components/sections/trending-locations.tsx` | TSX / React · 3,719 bytes · 104 lines | Reusable UI or feature component<br>imports: next/link, next/image, lucide-react<br>exports: default export<br>functions/methods (2): L58 function TrendingLocations(); L71 callback (inline callback)(location) |
| `components/sections/trending-tabs-section.tsx` | TSX / React · 4,288 bytes · 107 lines | Reusable UI or feature component<br>imports: react, next/link, @/components/ui/button, @/components/ui/tabs, @/components/property/property-card, @/components/property/property-skeleton, lucide-react<br>exports: default export<br>functions/methods (8): L26 function TrendingTabsSection({ limit = 8 }: TrendingTabsSectionProps); L31 callback (inline callback)(); L32 async callback fetchProperties(); L36 async callback (inline callback)(tab); L66 callback (inline callback)(tab); L77 callback (inline callback)(tab); L82 callback (inline callback)(_, i); L87 callback (inline callback)(property) |
| `components/sections/trust-highlights.tsx` | TSX / React · 1,606 bytes · 38 lines | Reusable UI or feature component<br>imports: lucide-react<br>exports: default export<br>functions/methods (2): L11 function TrustHighlights(); L18 callback (inline callback)({ title, icon: Icon }, index) |
| `components/sections/unit-converter-promo.tsx` | TSX / React · 1,487 bytes · 25 lines | Reusable UI or feature component<br>imports: next/link, lucide-react, @/components/ui/button<br>exports: default export<br>functions/methods (1): L5 function UnitConverterPromo() |
| `components/sections/verified-properties.tsx` | TSX / React · 7,128 bytes · 153 lines | Reusable UI or feature component<br>imports: react, next/link, @/components/ui/button, lucide-react, @/lib/utils<br>exports: default export<br>functions/methods (10): L9 function VerifiedProperties(); L14 callback (inline callback)(); L15 async callback fetchProperties(); L38 callback (inline callback)(_, i); L63 callback (inline callback)(); L63 callback (inline callback)(i); L71 callback (inline callback)(); L71 callback (inline callback)(i); L84 callback (inline callback)(property); L93 callback (inline callback)(e) |
| `components/sections/why-choose-us.tsx` | TSX / React · 4,085 bytes · 89 lines | Reusable UI or feature component<br>imports: lucide-react<br>exports: default export<br>functions/methods (2): L36 function WhyChooseUs(); L62 callback (inline callback)(feature, index) |
| `components/sections/youtube-facade.tsx` | TSX / React · 1,757 bytes · 63 lines | Reusable UI or feature component<br>imports: react, next/image, lucide-react<br>exports: default export<br>functions/methods (2): L15 function YouTubeFacade({ videoId, title, className, }: { videoId: string title: string className?: string }); L43 callback (inline callback)() |
| `components/seo/breadcrumb-json-ld.tsx` | TSX / React · 557 bytes · 26 lines | Reusable UI or feature component<br>exports: default export<br>functions/methods (2): L6 function BreadcrumbJsonLd({ items }: { items: BreadcrumbItem[] }); L7 callback (inline callback)(item, index) |
| `components/services/service-enquiry-form.tsx` | TSX / React · 6,853 bytes · 193 lines | Reusable UI or feature component<br>imports: react, @/components/ui/button, @/components/ui/input, @/components/ui/textarea, @/components/ui/label, @/components/ui/select, lucide-react, @/lib/notify<br>exports: default export<br>functions/methods (8): L18 function ServiceEnquiryForm({ serviceName, serviceId, compact = false }: ServiceEnquiryFormProps); L30 async callback handleSubmit(e: React.FormEvent); L79 callback (inline callback)(); L98 callback (inline callback)(e); L113 callback (inline callback)(e); L131 callback (inline callback)(e); L142 callback (inline callback)(value); L166 callback (inline callback)(e) |
| `components/showcase/showcase-enquiry.tsx` | TSX / React · 2,733 bytes · 70 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/components/ui/button, @/components/enquiry/verified-enquiry-form<br>exports: ShowcaseEnquiryPanel, MobileEnquiryBar, ShareButton<br>functions/methods (6): L9 function ShowcaseEnquiryPanel({ showcaseSlug, propertyName }: { showcaseSlug: string; propertyName: string }); L27 function MobileEnquiryBar({ price }: { price: string }); L46 function ShareButton({ title }: { title: string }); L49 async callback share(); L58 callback (inline callback)(); L65 callback (inline callback)() |
| `components/showcase/showcase-gallery.tsx` | TSX / React · 7,365 bytes · 172 lines | Reusable UI or feature component<br>imports: react, next/image, lucide-react, @/components/ui/dialog, @/lib/utils<br>exports: ShowcaseGallery<br>functions/methods (18): L17 function ShowcaseGallery({ images, title, children }: ShowcaseGalleryProps); L24 callback (inline callback)(next: number); L26 callback (inline callback)(); L29 callback (inline callback)({ gsap }); L33 callback (inline callback)(); L38 callback (inline callback)(); L40 callback onKey(event: KeyboardEvent); L45 callback (inline callback)(); L56 callback onTouchEnd(event: React.TouchEvent); L67 callback (inline callback)(event); L89 callback (inline callback)(); L99 callback (inline callback)(); L107 callback (inline callback)(); L122 callback (inline callback)(image, position); L129 callback (inline callback)(); L145 callback (inline callback)(event); L157 callback (inline callback)(); L163 callback (inline callback)() |
| `components/showcase/showcase-motion.tsx` | TSX / React · 1,565 bytes · 51 lines | Reusable UI or feature component<br>imports: react<br>exports: ShowcaseMotion<br>functions/methods (7): L10 function ShowcaseMotion({ children, className }: { children: React.ReactNode; className?: string }); L13 callback (inline callback)(); L18 async callback (inline callback)(); L23 callback (inline callback)(); L28 callback onEnter(items); L37 callback (inline callback)(); L40 callback (inline callback)() |
| `components/site-visits/admin-site-visits.tsx` | TSX / React · 10,418 bytes · 266 lines | Reusable UI or feature component<br>imports: react, next/link, swr, lucide-react, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/label, @/components/ui/textarea<br>exports: default export<br>functions/methods (14): L13 function formatVisitTime(value: string); L73 async callback fetcher(url: string); L76 callback (inline callback)(); L82 function AdminSiteVisits(); L92 async function decide(id: string, action: "approve" \| "reject"); L101 callback (inline callback)(); L118 callback (inline callback)(sum, value); L123 callback (inline callback)(item); L133 callback (inline callback)(); L160 callback (inline callback)(visit); L225 callback (inline callback)(); L233 callback (inline callback)(); L250 callback (inline callback)(event); L252 callback (inline callback)() |
| `components/site-visits/book-visit-dialog.tsx` | TSX / React · 7,695 bytes · 218 lines | Reusable UI or feature component<br>imports: react, swr, lucide-react, @/components/ui/button, @/components/ui/dialog, @/components/ui/input, @/components/ui/label, @/components/ui/textarea, @/lib/utils<br>exports: default export<br>functions/methods (15): L21 async callback slotFetcher(url: string); L23 callback (inline callback)(); L28 function istDateString(offsetDays: number); L38 function BookVisitDialog({ propertyId, propertyName }: BookVisitDialogProps); L54 function handleOpenChange(next: boolean); L64 function handleDateChange(value: string); L70 async function handleSubmit(event: React.FormEvent); L84 callback (inline callback)(); L129 callback (inline callback)(); L144 callback (inline callback)(event); L154 callback (inline callback)(option); L158 callback (inline callback)(option); L164 callback (inline callback)(); L189 callback (inline callback)(event); L200 callback (inline callback)(event) |
| `components/site-visits/visits-list.tsx` | TSX / React · 9,944 bytes · 258 lines | Reusable UI or feature component<br>imports: react, swr, lucide-react, @/components/ui/badge, @/components/ui/button, @/components/ui/card, @/components/ui/input, @/components/ui/label<br>exports: default export<br>functions/methods (17): L50 async callback fetcher(url: string); L52 callback (inline callback)(); L57 function formatVisitTime(value: string); L63 function istDateString(offsetDays: number); L71 function VisitsList({ role }: VisitsListProps); L80 async function runAction(visitId: string, body: Record<string, string>); L89 callback (inline callback)(); L124 callback (inline callback)(visit); L171 callback (inline callback)(); L176 callback (inline callback)(); L185 callback (inline callback)(); L195 callback (inline callback)(); L204 callback (inline callback)(); L214 callback (inline callback)(event); L228 callback (inline callback)(event); L237 callback (inline callback)(event); L240 callback (inline callback)(slot) |
| `components/theme-provider.tsx` | TSX / React · 292 bytes · 11 lines | Reusable UI or feature component<br>imports: react, next-themes<br>exports: ThemeProvider<br>functions/methods (1): L9 function ThemeProvider({ children, ...props }: ThemeProviderProps) |
| `components/tools/bigha-acre-converter.tsx` | TSX / React · 8,897 bytes · 95 lines | Reusable UI or feature component<br>imports: react, lucide-react<br>exports: default export<br>functions/methods (8): L23 function formatAcres(value: number); L27 function BighaAcreConverter(); L31 callback (inline callback)(region); L63 callback (inline callback)(); L67 callback (inline callback)(event); L68 callback (inline callback)(region); L75 callback (inline callback)(event); L81 callback (inline callback)(event) |
| `components/tools/bigha-acre-guide.tsx` | TSX / React · 12,154 bytes · 201 lines | Reusable UI or feature component<br>imports: react<br>exports: default export<br>functions/methods (6): L34 function Source({ domain }: { domain: string }); L47 function SectionHeader({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children?: ReactNode }); L60 function BighaAcreGuide(); L94 callback (inline callback)([bigha, acre]); L123 callback (inline callback)(row); L187 callback (inline callback)(row) |
| `components/ui/accordion.tsx` | TSX / React · 2,054 bytes · 66 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-accordion, lucide-react, @/lib/utils<br>exports: Accordion, AccordionItem, AccordionTrigger, AccordionContent<br>functions/methods (4): L9 function Accordion({ ...props }: React.ComponentProps<typeof AccordionPrimitive.Root>); L15 function AccordionItem({ className, ...props }: React.ComponentProps<typeof AccordionPrimitive.Item>); L28 function AccordionTrigger({ className, children, ...props }: React.ComponentProps<typeof AccordionPrimitive.Trigger>); L50 function AccordionContent({ className, children, ...props }: React.ComponentProps<typeof AccordionPrimitive.Content>) |
| `components/ui/alert-dialog.tsx` | TSX / React · 3,867 bytes · 157 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-alert-dialog, @/lib/utils, @/components/ui/button<br>exports: AlertDialog, AlertDialogPortal, AlertDialogOverlay, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogFooter, AlertDialogTitle, AlertDialogDescription, AlertDialogAction, AlertDialogCancel<br>functions/methods (11): L9 function AlertDialog({ ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Root>); L15 function AlertDialogTrigger({ ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Trigger>); L23 function AlertDialogPortal({ ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Portal>); L31 function AlertDialogOverlay({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Overlay>); L47 function AlertDialogContent({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Content>); L66 function AlertDialogHeader({ className, ...props }: React.ComponentProps<'div'>); L79 function AlertDialogFooter({ className, ...props }: React.ComponentProps<'div'>); L95 function AlertDialogTitle({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Title>); L108 function AlertDialogDescription({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Description>); L121 function AlertDialogAction({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Action>); L133 function AlertDialogCancel({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Cancel>) |
| `components/ui/alert.tsx` | TSX / React · 1,617 bytes · 66 lines | Reusable UI or feature component<br>imports: react, class-variance-authority, @/lib/utils<br>exports: Alert, AlertTitle, AlertDescription<br>functions/methods (3): L22 function Alert({ className, variant, ...props }: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>); L37 function AlertTitle({ className, ...props }: React.ComponentProps<'div'>); L50 function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) |
| `components/ui/aspect-ratio.tsx` | TSX / React · 280 bytes · 11 lines | Reusable UI or feature component<br>imports: @radix-ui/react-aspect-ratio<br>exports: AspectRatio<br>functions/methods (1): L5 function AspectRatio({ ...props }: React.ComponentProps<typeof AspectRatioPrimitive.Root>) |
| `components/ui/avatar.tsx` | TSX / React · 1,099 bytes · 53 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-avatar, @/lib/utils<br>exports: Avatar, AvatarImage, AvatarFallback<br>functions/methods (3): L8 function Avatar({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Root>); L24 function AvatarImage({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Image>); L37 function AvatarFallback({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Fallback>) |
| `components/ui/badge.tsx` | TSX / React · 1,632 bytes · 46 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-slot, class-variance-authority, @/lib/utils<br>exports: Badge, badgeVariants<br>functions/methods (1): L28 function Badge({ className, variant, asChild = false, ...props }: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) |
| `components/ui/breadcrumb.tsx` | TSX / React · 2,358 bytes · 109 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-slot, lucide-react, @/lib/utils<br>exports: Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbEllipsis<br>functions/methods (7): L7 function Breadcrumb({ ...props }: React.ComponentProps<'nav'>); L11 function BreadcrumbList({ className, ...props }: React.ComponentProps<'ol'>); L24 function BreadcrumbItem({ className, ...props }: React.ComponentProps<'li'>); L34 function BreadcrumbLink({ asChild, className, ...props }: React.ComponentProps<'a'> & { asChild?: boolean }); L52 function BreadcrumbPage({ className, ...props }: React.ComponentProps<'span'>); L65 function BreadcrumbSeparator({ children, className, ...props }: React.ComponentProps<'li'>); L83 function BreadcrumbEllipsis({ className, ...props }: React.ComponentProps<'span'>) |
| `components/ui/button-group.tsx` | TSX / React · 2,212 bytes · 83 lines | Reusable UI or feature component<br>imports: @radix-ui/react-slot, class-variance-authority, @/lib/utils, @/components/ui/separator<br>exports: ButtonGroup, ButtonGroupSeparator, ButtonGroupText, buttonGroupVariants<br>functions/methods (3): L24 function ButtonGroup({ className, orientation, ...props }: React.ComponentProps<'div'> & VariantProps<typeof buttonGroupVariants>); L40 function ButtonGroupText({ className, asChild = false, ...props }: React.ComponentProps<'div'> & { asChild?: boolean }); L60 function ButtonGroupSeparator({ className, orientation = 'vertical', ...props }: React.ComponentProps<typeof Separator>) |
| `components/ui/button.tsx` | TSX / React · 2,143 bytes · 60 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-slot, class-variance-authority, @/lib/utils<br>exports: Button, buttonVariants<br>functions/methods (1): L39 function Button({ className, variant, size, asChild = false, ...props }: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) |
| `components/ui/calendar.tsx` | TSX / React · 7,679 bytes · 213 lines | Reusable UI or feature component<br>imports: react, lucide-react, react-day-picker, @/lib/utils, @/components/ui/button<br>exports: Calendar, CalendarDayButton<br>functions/methods (7): L14 function Calendar({ className, classNames, showOutsideDays = true, captionLayout = 'label', buttonVariant = 'ghost', formatters, components, ...props }: React.ComponentP…; L39 callback formatMonthDropdown(date); L128 callback Root({ className, rootRef, ...props }); L138 callback Chevron({ className, orientation, ...props }); L159 callback WeekNumber({ children, ...props }); L175 function CalendarDayButton({ className, day, modifiers, ...props }: React.ComponentProps<typeof DayButton>); L184 callback (inline callback)() |
| `components/ui/card.tsx` | TSX / React · 1,990 bytes · 92 lines | Reusable UI or feature component<br>imports: react, @/lib/utils<br>exports: Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent<br>functions/methods (7): L5 function Card({ className, ...props }: React.ComponentProps<'div'>); L18 function CardHeader({ className, ...props }: React.ComponentProps<'div'>); L31 function CardTitle({ className, ...props }: React.ComponentProps<'div'>); L41 function CardDescription({ className, ...props }: React.ComponentProps<'div'>); L51 function CardAction({ className, ...props }: React.ComponentProps<'div'>); L64 function CardContent({ className, ...props }: React.ComponentProps<'div'>); L74 function CardFooter({ className, ...props }: React.ComponentProps<'div'>) |
| `components/ui/carousel.tsx` | TSX / React · 5,562 bytes · 241 lines | Reusable UI or feature component<br>imports: react, embla-carousel-react, lucide-react, @/lib/utils, @/components/ui/button<br>exports: CarouselApi, Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext<br>functions/methods (13): L35 function useCarousel(); L45 function Carousel({ orientation = 'horizontal', opts, setApi, plugins, className, children, ...props }: React.ComponentProps<'div'> & CarouselProps); L64 callback (inline callback)(api: CarouselApi); L70 callback (inline callback)(); L74 callback (inline callback)(); L79 callback (inline callback)(event: React.KeyboardEvent<HTMLDivElement>); L91 callback (inline callback)(); L96 callback (inline callback)(); L102 callback (inline callback)(); L135 function CarouselContent({ className, ...props }: React.ComponentProps<'div'>); L156 function CarouselItem({ className, ...props }: React.ComponentProps<'div'>); L174 function CarouselPrevious({ className, variant = 'outline', size = 'icon', ...props }: React.ComponentProps<typeof Button>); L204 function CarouselNext({ className, variant = 'outline', size = 'icon', ...props }: React.ComponentProps<typeof Button>) |
| `components/ui/chart.tsx` | TSX / React · 9,786 bytes · 353 lines | Reusable UI or feature component<br>imports: react, recharts, @/lib/utils<br>exports: ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartStyle<br>functions/methods (12): L27 function useChart(); L37 function ChartContainer({ id, className, children, config, ...props }: React.ComponentProps<'div'> & { config: ChartConfig children: React.ComponentProps< typeof Rechart…; L72 callback ChartStyle({ id, config }: { id: string; config: ChartConfig }); L74 callback (inline callback)([, config]); L86 callback (inline callback)([theme, prefix]); L89 callback (inline callback)([key, itemConfig]); L107 function ChartTooltipContent({ active, payload, className, indicator = 'dot', hideLabel = false, hideIndicator = false, label, labelFormatter, labelClassName, formatter,…; L131 callback (inline callback)(); L182 callback (inline callback)(item, index); L253 function ChartLegendContent({ className, hideIcon = false, payload, verticalAlign = 'bottom', nameKey, }: React.ComponentProps<'div'> & Pick<RechartsPrimitive.LegendProp…; L278 callback (inline callback)(item); L308 function getPayloadConfigFromPayload(config: ChartConfig, payload: unknown, key: string) |
| `components/ui/checkbox.tsx` | TSX / React · 1,227 bytes · 32 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-checkbox, lucide-react, @/lib/utils<br>exports: Checkbox<br>functions/methods (1): L9 function Checkbox({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) |
| `components/ui/collapsible.tsx` | TSX / React · 800 bytes · 33 lines | Reusable UI or feature component<br>imports: @radix-ui/react-collapsible<br>exports: Collapsible, CollapsibleTrigger, CollapsibleContent<br>functions/methods (3): L5 function Collapsible({ ...props }: React.ComponentProps<typeof CollapsiblePrimitive.Root>); L11 function CollapsibleTrigger({ ...props }: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>); L22 function CollapsibleContent({ ...props }: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) |
| `components/ui/combo-select.tsx` | TSX / React · 10,723 bytes · 351 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/utils<br>exports: ComboSelect, MultiComboSelect<br>functions/methods (26): L29 function ComboSelect({ value, onChange, options, onAddNew, placeholder = "Select or add new...", label, multiple = false, loading = false, className, disabled = false, d…; L51 callback (inline callback)(); L68 callback (inline callback)(); L69 callback handleClickOutside(event: MouseEvent); L76 callback (inline callback)(); L80 callback (inline callback)(); L82 callback (inline callback)(); L83 callback (inline callback)(); L87 callback (inline callback)(opt); L91 callback isValueSelected(optionName: string); L98 callback handleSelect(optionName: string); L101 callback (inline callback)(v); L112 async callback handleAddNew(); L116 callback (inline callback)(opt); L139 callback handleKeyDown(e: React.KeyboardEvent); L143 callback (inline callback)(opt); L157 callback removeTag(tagName: string, e: React.MouseEvent); L160 callback (inline callback)(v); L166 callback (inline callback)(opt); L180 callback (inline callback)(tag); L188 callback (inline callback)(e); L200 callback (inline callback)(); L212 callback (inline callback)(e); L251 callback (inline callback)(option); L254 callback (inline callback)(); L324 function MultiComboSelect({ value = [], onChange, options, onAddNew, placeholder = "Select or add items...", label, loading = false, className, disabled = false, dropdow… |
| `components/ui/command.tsx` | TSX / React · 4,824 bytes · 184 lines | Reusable UI or feature component<br>imports: react, cmdk, lucide-react, @/lib/utils, @/components/ui/dialog<br>exports: Command, CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem, CommandShortcut, CommandSeparator<br>functions/methods (9): L16 function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>); L32 function CommandDialog({ title = 'Command Palette', description = 'Search for a command to run...', children, className, showCloseButton = true, ...props }: React.Compon…; L63 function CommandInput({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Input>); L85 function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>); L101 function CommandEmpty({ ...props }: React.ComponentProps<typeof CommandPrimitive.Empty>); L113 function CommandGroup({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Group>); L129 function CommandSeparator({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Separator>); L142 function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>); L158 function CommandShortcut({ className, ...props }: React.ComponentProps<'span'>) |
| `components/ui/context-menu.tsx` | TSX / React · 8,282 bytes · 252 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-context-menu, lucide-react, @/lib/utils<br>exports: ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ContextMenuCheckboxItem, ContextMenuRadioItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuShortcut, ContextMenuGroup, ContextMenuPortal, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuRadioGroup<br>functions/methods (15): L9 function ContextMenu({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Root>); L15 function ContextMenuTrigger({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Trigger>); L23 function ContextMenuGroup({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Group>); L31 function ContextMenuPortal({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Portal>); L39 function ContextMenuSub({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Sub>); L45 function ContextMenuRadioGroup({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.RadioGroup>); L56 function ContextMenuSubTrigger({ className, inset, children, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.SubTrigger> & { inset?: boolean }); L80 function ContextMenuSubContent({ className, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.SubContent>); L96 function ContextMenuContent({ className, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Content>); L114 function ContextMenuItem({ className, inset, variant = 'default', ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Item> & { inset?: boolean variant?: 'defau…; L137 function ContextMenuCheckboxItem({ className, children, checked, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.CheckboxItem>); L163 function ContextMenuRadioItem({ className, children, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.RadioItem>); L187 function ContextMenuLabel({ className, inset, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Label> & { inset?: boolean }); L207 function ContextMenuSeparator({ className, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Separator>); L220 function ContextMenuShortcut({ className, ...props }: React.ComponentProps<'span'>) |
| `components/ui/dialog.tsx` | TSX / React · 3,985 bytes · 143 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-dialog, lucide-react, @/lib/utils<br>exports: Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogOverlay, DialogPortal, DialogTitle, DialogTrigger<br>functions/methods (10): L9 function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>); L15 function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>); L21 function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>); L27 function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>); L33 function DialogOverlay({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Overlay>); L49 function DialogContent({ className, children, showCloseButton = true, ...props }: React.ComponentProps<typeof DialogPrimitive.Content> & { showCloseButton?: boolean }); L83 function DialogHeader({ className, ...props }: React.ComponentProps<'div'>); L93 function DialogFooter({ className, ...props }: React.ComponentProps<'div'>); L106 function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>); L119 function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) |
| `components/ui/drawer.tsx` | TSX / React · 4,258 bytes · 135 lines | Reusable UI or feature component<br>imports: react, vaul, @/lib/utils<br>exports: Drawer, DrawerPortal, DrawerOverlay, DrawerTrigger, DrawerClose, DrawerContent, DrawerHeader, DrawerFooter, DrawerTitle, DrawerDescription<br>functions/methods (10): L8 function Drawer({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Root>); L14 function DrawerTrigger({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Trigger>); L20 function DrawerPortal({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Portal>); L26 function DrawerClose({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Close>); L32 function DrawerOverlay({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Overlay>); L48 function DrawerContent({ className, children, ...props }: React.ComponentProps<typeof DrawerPrimitive.Content>); L75 function DrawerHeader({ className, ...props }: React.ComponentProps<'div'>); L88 function DrawerFooter({ className, ...props }: React.ComponentProps<'div'>); L98 function DrawerTitle({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Title>); L111 function DrawerDescription({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Description>) |
| `components/ui/dropdown-menu.tsx` | TSX / React · 8,432 bytes · 257 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-dropdown-menu, lucide-react, @/lib/utils<br>exports: DropdownMenu, DropdownMenuPortal, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent<br>functions/methods (15): L9 function DropdownMenu({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Root>); L15 function DropdownMenuPortal({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Portal>); L23 function DropdownMenuTrigger({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>); L34 function DropdownMenuContent({ className, sideOffset = 4, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Content>); L54 function DropdownMenuGroup({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Group>); L62 function DropdownMenuItem({ className, inset, variant = 'default', ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & { inset?: boolean variant?: 'def…; L85 function DropdownMenuCheckboxItem({ className, children, checked, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem>); L111 function DropdownMenuRadioGroup({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.RadioGroup>); L122 function DropdownMenuRadioItem({ className, children, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem>); L146 function DropdownMenuLabel({ className, inset, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & { inset?: boolean }); L166 function DropdownMenuSeparator({ className, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>); L179 function DropdownMenuShortcut({ className, ...props }: React.ComponentProps<'span'>); L195 function DropdownMenuSub({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Sub>); L201 function DropdownMenuSubTrigger({ className, inset, children, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & { inset?: boolean }); L225 function DropdownMenuSubContent({ className, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.SubContent>) |
| `components/ui/empty.tsx` | TSX / React · 2,401 bytes · 104 lines | Reusable UI or feature component<br>imports: class-variance-authority, @/lib/utils<br>exports: Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyContent, EmptyMedia<br>functions/methods (6): L5 function Empty({ className, ...props }: React.ComponentProps<'div'>); L18 function EmptyHeader({ className, ...props }: React.ComponentProps<'div'>); L46 function EmptyMedia({ className, variant = 'default', ...props }: React.ComponentProps<'div'> & VariantProps<typeof emptyMediaVariants>); L61 function EmptyTitle({ className, ...props }: React.ComponentProps<'div'>); L71 function EmptyDescription({ className, ...props }: React.ComponentProps<'p'>); L84 function EmptyContent({ className, ...props }: React.ComponentProps<'div'>) |
| `components/ui/field.tsx` | TSX / React · 6,055 bytes · 244 lines | Reusable UI or feature component<br>imports: react, class-variance-authority, @/lib/utils, @/components/ui/label, @/components/ui/separator<br>exports: Field, FieldLabel, FieldDescription, FieldError, FieldGroup, FieldLegend, FieldSeparator, FieldSet, FieldContent, FieldTitle<br>functions/methods (12): L10 function FieldSet({ className, ...props }: React.ComponentProps<'fieldset'>); L24 function FieldLegend({ className, variant = 'legend', ...props }: React.ComponentProps<'legend'> & { variant?: 'legend' \| 'label' }); L44 function FieldGroup({ className, ...props }: React.ComponentProps<'div'>); L81 function Field({ className, orientation = 'vertical', ...props }: React.ComponentProps<'div'> & VariantProps<typeof fieldVariants>); L97 function FieldContent({ className, ...props }: React.ComponentProps<'div'>); L110 function FieldLabel({ className, ...props }: React.ComponentProps<typeof Label>); L128 function FieldTitle({ className, ...props }: React.ComponentProps<'div'>); L141 function FieldDescription({ className, ...props }: React.ComponentProps<'p'>); L156 function FieldSeparator({ children, className, ...props }: React.ComponentProps<'div'> & { children?: React.ReactNode }); L186 function FieldError({ className, children, errors, ...props }: React.ComponentProps<'div'> & { errors?: Array<{ message?: string } \| undefined> }); L194 callback (inline callback)(); L210 callback (inline callback)(error, index) |
| `components/ui/form.tsx` | TSX / React · 3,761 bytes · 167 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-label, @radix-ui/react-slot, react-hook-form, @/lib/utils, @/components/ui/label<br>exports: useFormField, Form, FormItem, FormLabel, FormControl, FormDescription, FormMessage, FormField<br>functions/methods (7): L32 callback FormField({ ...props }: ControllerProps<TFieldValues, TName>); L45 callback useFormField(); L76 function FormItem({ className, ...props }: React.ComponentProps<'div'>); L90 function FormLabel({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>); L107 function FormControl({ ...props }: React.ComponentProps<typeof Slot>); L125 function FormDescription({ className, ...props }: React.ComponentProps<'p'>); L138 function FormMessage({ className, ...props }: React.ComponentProps<'p'>) |
| `components/ui/hover-card.tsx` | TSX / React · 1,533 bytes · 44 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-hover-card, @/lib/utils<br>exports: HoverCard, HoverCardTrigger, HoverCardContent<br>functions/methods (3): L8 function HoverCard({ ...props }: React.ComponentProps<typeof HoverCardPrimitive.Root>); L14 function HoverCardTrigger({ ...props }: React.ComponentProps<typeof HoverCardPrimitive.Trigger>); L22 function HoverCardContent({ className, align = 'center', sideOffset = 4, ...props }: React.ComponentProps<typeof HoverCardPrimitive.Content>) |
| `components/ui/input-group.tsx` | TSX / React · 5,031 bytes · 169 lines | Reusable UI or feature component<br>imports: class-variance-authority, @/lib/utils, @/components/ui/button, @/components/ui/input, @/components/ui/textarea<br>exports: InputGroup, InputGroupAddon, InputGroupButton, InputGroupText, InputGroupInput, InputGroupTextarea<br>functions/methods (7): L10 function InputGroup({ className, ...props }: React.ComponentProps<'div'>); L59 function InputGroupAddon({ className, align = 'inline-start', ...props }: React.ComponentProps<'div'> & VariantProps<typeof inputGroupAddonVariants>); L70 callback (inline callback)(e); L99 function InputGroupButton({ className, type = 'button', variant = 'ghost', size = 'xs', ...props }: Omit<React.ComponentProps<typeof Button>, 'size'> & VariantProps<type…; L118 function InputGroupText({ className, ...props }: React.ComponentProps<'span'>); L130 function InputGroupInput({ className, ...props }: React.ComponentProps<'input'>); L146 function InputGroupTextarea({ className, ...props }: React.ComponentProps<'textarea'>) |
| `components/ui/input-otp.tsx` | TSX / React · 2,256 bytes · 77 lines | Reusable UI or feature component<br>imports: react, input-otp, lucide-react, @/lib/utils<br>exports: InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator<br>functions/methods (4): L9 function InputOTP({ className, containerClassName, ...props }: React.ComponentProps<typeof OTPInput> & { containerClassName?: string }); L29 function InputOTPGroup({ className, ...props }: React.ComponentProps<'div'>); L39 function InputOTPSlot({ index, className, ...props }: React.ComponentProps<'div'> & { index: number }); L69 function InputOTPSeparator({ ...props }: React.ComponentProps<'div'>) |
| `components/ui/input.tsx` | TSX / React · 963 bytes · 21 lines | Reusable UI or feature component<br>imports: react, @/lib/utils<br>exports: Input<br>functions/methods (1): L5 function Input({ className, type, ...props }: React.ComponentProps<'input'>) |
| `components/ui/item.tsx` | TSX / React · 4,503 bytes · 193 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-slot, class-variance-authority, @/lib/utils, @/components/ui/separator<br>exports: Item, ItemMedia, ItemContent, ItemActions, ItemGroup, ItemSeparator, ItemTitle, ItemDescription, ItemHeader, ItemFooter<br>functions/methods (10): L8 function ItemGroup({ className, ...props }: React.ComponentProps<'div'>); L19 function ItemSeparator({ className, ...props }: React.ComponentProps<typeof Separator>); L54 function Item({ className, variant = 'default', size = 'default', asChild = false, ...props }: React.ComponentProps<'div'> & VariantProps<typeof itemVariants> & { asChil…; L91 function ItemMedia({ className, variant = 'default', ...props }: React.ComponentProps<'div'> & VariantProps<typeof itemMediaVariants>); L106 function ItemContent({ className, ...props }: React.ComponentProps<'div'>); L119 function ItemTitle({ className, ...props }: React.ComponentProps<'div'>); L132 function ItemDescription({ className, ...props }: React.ComponentProps<'p'>); L146 function ItemActions({ className, ...props }: React.ComponentProps<'div'>); L156 function ItemHeader({ className, ...props }: React.ComponentProps<'div'>); L169 function ItemFooter({ className, ...props }: React.ComponentProps<'div'>) |
| `components/ui/kbd.tsx` | TSX / React · 863 bytes · 28 lines | Reusable UI or feature component<br>imports: @/lib/utils<br>exports: Kbd, KbdGroup<br>functions/methods (2): L3 function Kbd({ className, ...props }: React.ComponentProps<'kbd'>); L18 function KbdGroup({ className, ...props }: React.ComponentProps<'div'>) |
| `components/ui/label.tsx` | TSX / React · 612 bytes · 24 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-label, @/lib/utils<br>exports: Label<br>functions/methods (1): L8 function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>) |
| `components/ui/menubar.tsx` | TSX / React · 8,404 bytes · 276 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-menubar, lucide-react, @/lib/utils<br>exports: Menubar, MenubarPortal, MenubarMenu, MenubarTrigger, MenubarContent, MenubarGroup, MenubarSeparator, MenubarLabel, MenubarItem, MenubarShortcut, MenubarCheckboxItem, MenubarRadioGroup, MenubarRadioItem, MenubarSub, MenubarSubTrigger, MenubarSubContent<br>functions/methods (16): L9 function Menubar({ className, ...props }: React.ComponentProps<typeof MenubarPrimitive.Root>); L25 function MenubarMenu({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Menu>); L31 function MenubarGroup({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Group>); L37 function MenubarPortal({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Portal>); L43 function MenubarRadioGroup({ ...props }: React.ComponentProps<typeof MenubarPrimitive.RadioGroup>); L51 function MenubarTrigger({ className, ...props }: React.ComponentProps<typeof MenubarPrimitive.Trigger>); L67 function MenubarContent({ className, align = 'start', alignOffset = -4, sideOffset = 8, ...props }: React.ComponentProps<typeof MenubarPrimitive.Content>); L91 function MenubarItem({ className, inset, variant = 'default', ...props }: React.ComponentProps<typeof MenubarPrimitive.Item> & { inset?: boolean variant?: 'default' \| 'd…; L114 function MenubarCheckboxItem({ className, children, checked, ...props }: React.ComponentProps<typeof MenubarPrimitive.CheckboxItem>); L140 function MenubarRadioItem({ className, children, ...props }: React.ComponentProps<typeof MenubarPrimitive.RadioItem>); L164 function MenubarLabel({ className, inset, ...props }: React.ComponentProps<typeof MenubarPrimitive.Label> & { inset?: boolean }); L184 function MenubarSeparator({ className, ...props }: React.ComponentProps<typeof MenubarPrimitive.Separator>); L197 function MenubarShortcut({ className, ...props }: React.ComponentProps<'span'>); L213 function MenubarSub({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Sub>); L219 function MenubarSubTrigger({ className, inset, children, ...props }: React.ComponentProps<typeof MenubarPrimitive.SubTrigger> & { inset?: boolean }); L243 function MenubarSubContent({ className, ...props }: React.ComponentProps<typeof MenubarPrimitive.SubContent>) |
| `components/ui/navigation-menu.tsx` | TSX / React · 6,651 bytes · 166 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-navigation-menu, class-variance-authority, lucide-react, @/lib/utils<br>exports: NavigationMenu, NavigationMenuList, NavigationMenuItem, NavigationMenuContent, NavigationMenuTrigger, NavigationMenuLink, NavigationMenuIndicator, NavigationMenuViewport, navigationMenuTriggerStyle<br>functions/methods (8): L8 function NavigationMenu({ className, children, viewport = true, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Root> & { viewport?: boolean }); L32 function NavigationMenuList({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.List>); L48 function NavigationMenuItem({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Item>); L65 function NavigationMenuTrigger({ className, children, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Trigger>); L85 function NavigationMenuContent({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Content>); L102 function NavigationMenuViewport({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Viewport>); L122 function NavigationMenuLink({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Link>); L138 function NavigationMenuIndicator({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Indicator>) |
| `components/ui/pagination.tsx` | TSX / React · 2,713 bytes · 127 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/utils, @/components/ui/button<br>exports: Pagination, PaginationContent, PaginationLink, PaginationItem, PaginationPrevious, PaginationNext, PaginationEllipsis<br>functions/methods (7): L11 function Pagination({ className, ...props }: React.ComponentProps<'nav'>); L23 function PaginationContent({ className, ...props }: React.ComponentProps<'ul'>); L36 function PaginationItem({ ...props }: React.ComponentProps<'li'>); L45 function PaginationLink({ className, isActive, size = 'icon', ...props }: PaginationLinkProps); L68 function PaginationPrevious({ className, ...props }: React.ComponentProps<typeof PaginationLink>); L85 function PaginationNext({ className, ...props }: React.ComponentProps<typeof PaginationLink>); L102 function PaginationEllipsis({ className, ...props }: React.ComponentProps<'span'>) |
| `components/ui/popover.tsx` | TSX / React · 1,636 bytes · 48 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-popover, @/lib/utils<br>exports: Popover, PopoverTrigger, PopoverContent, PopoverAnchor<br>functions/methods (4): L8 function Popover({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Root>); L14 function PopoverTrigger({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Trigger>); L20 function PopoverContent({ className, align = 'center', sideOffset = 4, ...props }: React.ComponentProps<typeof PopoverPrimitive.Content>); L42 function PopoverAnchor({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Anchor>) |
| `components/ui/popup-confirm.tsx` | TSX / React · 1,602 bytes · 48 lines | Reusable UI or feature component<br>imports: react<br>exports: PopupConfirm, PopupConfirmRoot<br>functions/methods (6): L4 function PopupConfirm({ message, onConfirm, onCancel }: { message: string; onConfirm: () => void; onCancel: () => void }); L21 function PopupConfirmRoot(); L26 callback (inline callback)(msg: string); L29 callback (inline callback)(resolve); L35 callback handleConfirm(); L40 callback handleCancel() |
| `components/ui/profile-trigger.tsx` | TSX / React · 2,424 bytes · 69 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/utils<br>exports: ProfileTrigger<br>functions/methods (5): L14 function getInitials(name: string); L18 callback (inline callback)(part); L30 callback ProfileTrigger({ name, src, className, ...props }, ref); L34 callback (inline callback)(); L56 callback (inline callback)() |
| `components/ui/progress.tsx` | TSX / React · 741 bytes · 31 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-progress, @/lib/utils<br>exports: Progress<br>functions/methods (1): L8 function Progress({ className, value, ...props }: React.ComponentProps<typeof ProgressPrimitive.Root>) |
| `components/ui/radio-group.tsx` | TSX / React · 1,467 bytes · 45 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-radio-group, lucide-react, @/lib/utils<br>exports: RadioGroup, RadioGroupItem<br>functions/methods (2): L9 function RadioGroup({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Root>); L22 function RadioGroupItem({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Item>) |
| `components/ui/resizable.tsx` | TSX / React · 2,030 bytes · 56 lines | Reusable UI or feature component<br>imports: react, lucide-react, react-resizable-panels, @/lib/utils<br>exports: ResizablePanelGroup, ResizablePanel, ResizableHandle<br>functions/methods (3): L9 function ResizablePanelGroup({ className, ...props }: React.ComponentProps<typeof ResizablePrimitive.PanelGroup>); L25 function ResizablePanel({ ...props }: React.ComponentProps<typeof ResizablePrimitive.Panel>); L31 function ResizableHandle({ withHandle, className, ...props }: React.ComponentProps<typeof ResizablePrimitive.PanelResizeHandle> & { withHandle?: boolean }) |
| `components/ui/scroll-area.tsx` | TSX / React · 1,646 bytes · 58 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-scroll-area, @/lib/utils<br>exports: ScrollArea, ScrollBar<br>functions/methods (2): L8 function ScrollArea({ className, children, ...props }: React.ComponentProps<typeof ScrollAreaPrimitive.Root>); L31 function ScrollBar({ className, orientation = 'vertical', ...props }: React.ComponentProps<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>) |
| `components/ui/select.tsx` | TSX / React · 6,259 bytes · 185 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-select, lucide-react, @/lib/utils<br>exports: Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectScrollDownButton, SelectScrollUpButton, SelectSeparator, SelectTrigger, SelectValue<br>functions/methods (10): L9 function Select({ ...props }: React.ComponentProps<typeof SelectPrimitive.Root>); L15 function SelectGroup({ ...props }: React.ComponentProps<typeof SelectPrimitive.Group>); L21 function SelectValue({ ...props }: React.ComponentProps<typeof SelectPrimitive.Value>); L27 function SelectTrigger({ className, size = 'default', children, ...props }: React.ComponentProps<typeof SelectPrimitive.Trigger> & { size?: 'sm' \| 'default' }); L53 function SelectContent({ className, children, position = 'popper', ...props }: React.ComponentProps<typeof SelectPrimitive.Content>); L88 function SelectLabel({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Label>); L101 function SelectItem({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Item>); L125 function SelectSeparator({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Separator>); L138 function SelectScrollUpButton({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>); L156 function SelectScrollDownButton({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) |
| `components/ui/separator.tsx` | TSX / React · 700 bytes · 28 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-separator, @/lib/utils<br>exports: Separator<br>functions/methods (1): L8 function Separator({ className, orientation = 'horizontal', decorative = true, ...props }: React.ComponentProps<typeof SeparatorPrimitive.Root>) |
| `components/ui/sheet.tsx` | TSX / React · 4,092 bytes · 139 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-dialog, lucide-react, @/lib/utils<br>exports: Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription<br>functions/methods (10): L9 function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>); L13 function SheetTrigger({ ...props }: React.ComponentProps<typeof SheetPrimitive.Trigger>); L19 function SheetClose({ ...props }: React.ComponentProps<typeof SheetPrimitive.Close>); L25 function SheetPortal({ ...props }: React.ComponentProps<typeof SheetPrimitive.Portal>); L31 function SheetOverlay({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Overlay>); L47 function SheetContent({ className, children, side = 'right', ...props }: React.ComponentProps<typeof SheetPrimitive.Content> & { side?: 'top' \| 'right' \| 'bottom' \| 'lef…; L84 function SheetHeader({ className, ...props }: React.ComponentProps<'div'>); L94 function SheetFooter({ className, ...props }: React.ComponentProps<'div'>); L104 function SheetTitle({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Title>); L117 function SheetDescription({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Description>) |
| `components/ui/sidebar.tsx` | TSX / React · 21,649 bytes · 726 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-slot, class-variance-authority, lucide-react, @/hooks/use-mobile, @/lib/utils, @/components/ui/button, @/components/ui/input, @/components/ui/separator, @/components/ui/sheet, @/components/ui/skeleton, @/components/ui/tooltip<br>exports: Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupAction, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInput, SidebarInset, SidebarMenu, SidebarMenuAction, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarMenuSkeleton, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarProvider, SidebarRail, SidebarSeparator, SidebarTrigger, useSidebar<br>functions/methods (34): L47 function useSidebar(); L56 function SidebarProvider({ defaultOpen = true, open: openProp, onOpenChange: setOpenProp, className, style, children, ...props }: React.ComponentProps<'div'> & { default…; L77 callback (inline callback)(value: boolean \| ((value: boolean) => boolean)); L92 callback (inline callback)(); L93 callback (inline callback)(open); L93 callback (inline callback)(open); L97 callback (inline callback)(); L98 callback handleKeyDown(event: KeyboardEvent); L109 callback (inline callback)(); L117 callback (inline callback)(); L154 function Sidebar({ side = 'left', variant = 'sidebar', collapsible = 'offcanvas', className, children, ...props }: React.ComponentProps<'div'> & { side?: 'left' \| 'right…; L256 function SidebarTrigger({ className, onClick, ...props }: React.ComponentProps<typeof Button>); L270 callback (inline callback)(event); L282 function SidebarRail({ className, ...props }: React.ComponentProps<'button'>); L307 function SidebarInset({ className, ...props }: React.ComponentProps<'main'>); L321 function SidebarInput({ className, ...props }: React.ComponentProps<typeof Input>); L335 function SidebarHeader({ className, ...props }: React.ComponentProps<'div'>); L346 function SidebarFooter({ className, ...props }: React.ComponentProps<'div'>); L357 function SidebarSeparator({ className, ...props }: React.ComponentProps<typeof Separator>); L371 function SidebarContent({ className, ...props }: React.ComponentProps<'div'>); L385 function SidebarGroup({ className, ...props }: React.ComponentProps<'div'>); L396 function SidebarGroupLabel({ className, asChild = false, ...props }: React.ComponentProps<'div'> & { asChild?: boolean }); L417 function SidebarGroupAction({ className, asChild = false, ...props }: React.ComponentProps<'button'> & { asChild?: boolean }); L440 function SidebarGroupContent({ className, ...props }: React.ComponentProps<'div'>); L454 function SidebarMenu({ className, ...props }: React.ComponentProps<'ul'>); L465 function SidebarMenuItem({ className, ...props }: React.ComponentProps<'li'>); L498 function SidebarMenuButton({ asChild = false, isActive = false, variant = 'default', size = 'default', tooltip, className, ...props }: React.ComponentProps<'button'> & {…; L548 function SidebarMenuAction({ className, asChild = false, showOnHover = false, ...props }: React.ComponentProps<'button'> & { asChild?: boolean showOnHover?: boolean }); L580 function SidebarMenuBadge({ className, ...props }: React.ComponentProps<'div'>); L602 function SidebarMenuSkeleton({ className, showIcon = false, ...props }: React.ComponentProps<'div'> & { showIcon?: boolean }); L610 callback (inline callback)(); L640 function SidebarMenuSub({ className, ...props }: React.ComponentProps<'ul'>); L655 function SidebarMenuSubItem({ className, ...props }: React.ComponentProps<'li'>); L669 function SidebarMenuSubButton({ asChild = false, size = 'md', isActive = false, className, ...props }: React.ComponentProps<'a'> & { asChild?: boolean size?: 'sm' \| 'md'… |
| `components/ui/skeleton.tsx` | TSX / React · 276 bytes · 13 lines | Reusable UI or feature component<br>imports: @/lib/utils<br>exports: Skeleton<br>functions/methods (1): L3 function Skeleton({ className, ...props }: React.ComponentProps<'div'>) |
| `components/ui/slider.tsx` | TSX / React · 1,990 bytes · 63 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-slider, @/lib/utils<br>exports: Slider<br>functions/methods (3): L8 function Slider({ className, defaultValue, value, min = 0, max = 100, ...props }: React.ComponentProps<typeof SliderPrimitive.Root>); L17 callback (inline callback)(); L52 callback (inline callback)(_, index) |
| `components/ui/sonner.tsx` | TSX / React · 1,798 bytes · 52 lines | Reusable UI or feature component<br>imports: next-themes, sonner<br>exports: Toaster<br>functions/methods (1): L14 callback Toaster({ ...props }: ToasterProps) |
| `components/ui/spinner.tsx` | TSX / React · 331 bytes · 16 lines | Reusable UI or feature component<br>imports: lucide-react, @/lib/utils<br>exports: Spinner<br>functions/methods (1): L5 function Spinner({ className, ...props }: React.ComponentProps<'svg'>) |
| `components/ui/switch.tsx` | TSX / React · 1,174 bytes · 31 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-switch, @/lib/utils<br>exports: Switch<br>functions/methods (1): L8 function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) |
| `components/ui/table.tsx` | TSX / React · 2,452 bytes · 116 lines | Reusable UI or feature component<br>imports: react, @/lib/utils<br>exports: Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption<br>functions/methods (8): L7 function Table({ className, ...props }: React.ComponentProps<'table'>); L22 function TableHeader({ className, ...props }: React.ComponentProps<'thead'>); L32 function TableBody({ className, ...props }: React.ComponentProps<'tbody'>); L42 function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>); L55 function TableRow({ className, ...props }: React.ComponentProps<'tr'>); L68 function TableHead({ className, ...props }: React.ComponentProps<'th'>); L81 function TableCell({ className, ...props }: React.ComponentProps<'td'>); L94 function TableCaption({ className, ...props }: React.ComponentProps<'caption'>) |
| `components/ui/tabs.tsx` | TSX / React · 1,971 bytes · 66 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-tabs, @/lib/utils<br>exports: Tabs, TabsList, TabsTrigger, TabsContent<br>functions/methods (4): L8 function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>); L21 function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>); L37 function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>); L53 function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) |
| `components/ui/textarea.tsx` | TSX / React · 760 bytes · 18 lines | Reusable UI or feature component<br>imports: react, @/lib/utils<br>exports: Textarea<br>functions/methods (1): L5 function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) |
| `components/ui/toast-provider.tsx` | TSX / React · 216 bytes · 8 lines | Reusable UI or feature component<br>imports: react-toastify, react-toastify/dist/ReactToastify.css<br>exports: ToastProvider<br>functions/methods (1): L6 function ToastProvider() |
| `components/ui/toggle-group.tsx` | TSX / React · 1,927 bytes · 73 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-toggle-group, class-variance-authority, @/lib/utils, @/components/ui/toggle<br>exports: ToggleGroup, ToggleGroupItem<br>functions/methods (2): L17 function ToggleGroup({ className, variant, size, children, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Root> & VariantProps<typeof toggleVariants>); L43 function ToggleGroupItem({ className, children, variant, size, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Item> & VariantProps<typeof toggleVariants>) |
| `components/ui/toggle.tsx` | TSX / React · 1,571 bytes · 47 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-toggle, class-variance-authority, @/lib/utils<br>exports: Toggle, toggleVariants<br>functions/methods (1): L31 function Toggle({ className, variant, size, ...props }: React.ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>) |
| `components/ui/tooltip.tsx` | TSX / React · 1,893 bytes · 61 lines | Reusable UI or feature component<br>imports: react, @radix-ui/react-tooltip, @/lib/utils<br>exports: Tooltip, TooltipTrigger, TooltipContent, TooltipProvider<br>functions/methods (4): L8 function TooltipProvider({ delayDuration = 0, ...props }: React.ComponentProps<typeof TooltipPrimitive.Provider>); L21 function Tooltip({ ...props }: React.ComponentProps<typeof TooltipPrimitive.Root>); L31 function TooltipTrigger({ ...props }: React.ComponentProps<typeof TooltipPrimitive.Trigger>); L37 function TooltipContent({ className, sideOffset = 0, children, ...props }: React.ComponentProps<typeof TooltipPrimitive.Content>) |
| `components/ui/use-mobile.tsx` | TSX / React · 565 bytes · 19 lines | Reusable UI or feature component<br>imports: react<br>exports: useIsMobile<br>functions/methods (4): L5 function useIsMobile(); L8 callback (inline callback)(); L10 callback onChange(); L15 callback (inline callback)() |
| `components/ui/use-toast.ts` | TypeScript · 66 bytes · 3 lines | Reusable UI or feature component<br>exports: useToast, toast |
| `components/ui/user-avatar.tsx` | TSX / React · 1,564 bytes · 52 lines | Reusable UI or feature component<br>imports: react, @/lib/utils<br>exports: UserAvatar, default export<br>functions/methods (4): L15 function getInitials(name?: string \| null); L18 callback (inline callback)(p); L26 function UserAvatar({ name, src, className, textClassName, alt }: UserAvatarProps); L43 callback (inline callback)() |
| `components/ui/whatsapp-button.tsx` | TSX / React · 9,999 bytes · 231 lines | Reusable UI or feature component<br>imports: react, lucide-react, @/lib/utils<br>exports: WHATSAPP_NUMBER, default export, PropertyWhatsAppLink, PropertyWhatsAppMobileBar<br>functions/methods (15): L10 function WhatsAppButton(); L14 callback (inline callback)(); L17 callback showButton(); L21 callback (inline callback)(); L24 callback (inline callback)(); L29 callback (inline callback)(); L31 callback (inline callback)(); L32 callback (inline callback)(); L33 callback (inline callback)(); L56 callback (inline callback)(e); L102 function PropertyWhatsAppLink({ propertyName, price, propertyUrl, withLabel = false, variant = "circle", className, }: PropertyWhatsAppLinkProps); L120 callback WhatsAppIcon(); L137 callback (inline callback)(e); L158 callback (inline callback)(e); L184 function PropertyWhatsAppMobileBar({ propertyName, price, phone, }: { propertyName: string price?: string phone?: string }) |
| `cr.md` | Markdown documentation · 3 bytes · 1 lines | Project documentation |
| `data/Land2Land_Bihar_Land_Guides_Final-8e8790.docx` | DOCX file · 4,436,618 bytes · 16,604 lines | Static application data |
| `data/Land2Land_Gujarat_Land_Guides_With_SEO-3e7155.docx` | DOCX file · 107,005 bytes · 419 lines | Static application data |
| `data/Land2Land_Karnataka_Land_Guides_Final-94aa06.docx` | DOCX file · 3,431,144 bytes · 12,967 lines | Static application data |
| `data/Land2Land_Punjab_Land_Guides_Final-14b2db.docx` | DOCX file · 1,703,069 bytes · 6,605 lines | Static application data |
| `data/Land2Land_Rajasthan_Land_Guides_With_SEO-720d7f.docx` | DOCX file · 87,467 bytes · 344 lines | Static application data |
| `data/Land2Land_Tamil_Nadu_Land_Guides_With_SEO-14bfe9.docx` | DOCX file · 96,233 bytes · 380 lines | Static application data |
| `data/Land2Land_Uttar_Pradesh_Land_Guides_Final-bf8d70.docx` | DOCX file · 4,133,346 bytes · 15,658 lines | Static application data |
| `data/golf-course-road-properties.json` | JSON data/config · 29,195 bytes · 612 lines | Static application data |
| `data/location-content.ts` | TypeScript · 73,625 bytes · 1,057 lines | Static application data<br>exports: LocationStat, FilterOption, PropertyListing, FeaturedProject, WhyPremiumCard, PriceTrend, SummaryStatBox, ConnectivityCard, NearbyInfrastructure, FAQ, SectorBreakdown, ComparisonRow, LocationContent, locationContentMap, getLocationContent, golfCourseRoad, sprRoad, dwarkaExpressway, golfCourseExtensionRoad, newGurgaon<br>functions/methods (1): L1046 function getLocationContent(slug: string) |
| `google2a84e53130347dd4.html` | HTML · 53 bytes · 1 lines | Project configuration, source, or static asset |
| `google6f4a1e619e90c33a.html` | HTML · 53 bytes · 1 lines | Project configuration, source, or static asset |
| `googlec8f150c9f14d99a9.html` | HTML · 53 bytes · 1 lines | Project configuration, source, or static asset |
| `hooks/use-compare.ts` | TypeScript · 1,942 bytes · 69 lines | Reusable React hook<br>imports: react, @/lib/property-compare<br>exports: useCompare<br>functions/methods (12): L13 function readIds(); L27 function writeIds(ids: string[]); L35 callback (inline callback)(listener); L38 function subscribe(listener: () => void); L41 callback (inline callback)(); L47 function useCompare(); L48 callback (inline callback)(); L50 callback (inline callback)(id: string); L53 callback (inline callback)(id: string); L62 callback (inline callback)(id: string); L63 callback (inline callback)(existing); L66 callback (inline callback)() |
| `hooks/use-favorites.ts` | TypeScript · 4,998 bytes · 139 lines | Reusable React hook<br>imports: react, swr, @/lib/favorites-local<br>exports: useFavorites, SavedPropertiesData, useSavedProperties<br>functions/methods (20): L21 async function fetchServerState(); L29 callback revalidateServer(); L29 callback (inline callback)(key); L34 async function mergeGuestFavorites(); L41 callback (inline callback)(item); L49 function useFavorites(); L51 callback (inline callback)(); L55 callback (inline callback)(); L58 callback (inline callback)(); L59 callback (inline callback)(); L69 callback (inline callback)(id: string); L69 callback (inline callback)(item); L74 async callback (inline callback)(listing: LocalFavorite); L85 async callback (inline callback)(); L99 callback (inline callback)(value); L104 callback (inline callback)(); L119 function useSavedProperties(); L123 async callback (inline callback)(url: string); L135 callback (inline callback)(); L137 callback (inline callback)(listing: LocalFavorite) |
| `hooks/use-geolocation.ts` | TypeScript · 8,017 bytes · 269 lines | Reusable React hook<br>imports: react<br>exports: GeoLocation, UseGeolocationReturn, calculateDistance, formatDistance, useGeolocation<br>functions/methods (13): L35 function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number); L51 function toRad(deg: number); L56 function formatDistance(km: number); L66 function useGeolocation(); L73 async callback (inline callback)(); L80 callback (inline callback)(); L90 callback (inline callback)(); L91 callback (inline callback)(resolve, reject); L98 async callback (inline callback)(position); L123 callback (inline callback)(err); L148 async callback (inline callback)(); L203 async callback (inline callback)(); L256 callback (inline callback)() |
| `hooks/use-mobile.ts` | TypeScript · 565 bytes · 19 lines | Reusable React hook<br>imports: react<br>exports: useIsMobile<br>functions/methods (4): L5 function useIsMobile(); L8 callback (inline callback)(); L10 callback onChange(); L15 callback (inline callback)() |
| `hooks/use-mobile.tsx` | TSX / React · 565 bytes · 19 lines | Reusable React hook<br>imports: react<br>exports: useIsMobile<br>functions/methods (4): L5 function useIsMobile(); L8 callback (inline callback)(); L10 callback onChange(); L15 callback (inline callback)() |
| `hooks/use-recently-viewed.ts` | TypeScript · 1,647 bytes · 70 lines | Reusable React hook<br>imports: react<br>exports: RecentlyViewedProperty, useRecentlyViewed<br>functions/methods (6): L19 function useRecentlyViewed(); L24 callback (inline callback)(); L38 callback (inline callback)(property: RecentlyViewedProperty); L39 callback (inline callback)(prev); L41 callback (inline callback)(item); L54 callback (inline callback)() |
| `hooks/use-toast.ts` | TypeScript · 1,034 bytes · 31 lines | Reusable React hook<br>imports: react, @/lib/notify<br>exports: useToast, toast<br>functions/methods (2): L18 function toast({ title, description, variant = 'default', duration }: LegacyToastInput); L27 function useToast() |
| `hooks/use-voice-search.ts` | TypeScript · 5,691 bytes · 202 lines | Reusable React hook<br>imports: react<br>exports: useVoiceSearch<br>functions/methods (10): L74 function useVoiceSearch(options: UseVoiceSearchOptions = {}); L84 callback (inline callback)(); L92 callback (inline callback)(); L118 callback (inline callback)(); L124 callback (inline callback)(event: SpeechRecognitionEvent); L140 callback (inline callback)(event: SpeechRecognitionErrorEvent); L164 callback (inline callback)(); L177 callback (inline callback)(); L184 callback (inline callback)(); L185 callback (inline callback)() |
| `hooks/useValidateLink.ts` | TypeScript · 2,322 bytes · 76 lines | Reusable React hook<br>imports: react, @/lib/link-validator<br>exports: useValidateLink, useValidateLinks<br>functions/methods (11): L17 function useValidateLink(href: string); L20 callback (inline callback)(); L43 function useValidateLinks(links: Array<{ name: string; href: string }>); L52 callback (inline callback)(link); L57 callback (inline callback)(); L59 callback (inline callback)(r); L63 callback (inline callback)(b); L71 callback (inline callback)(r); L72 callback (inline callback)(r); L73 callback (inline callback)(r); L74 callback (inline callback)(r) |
| `info.php` | PHP · 19 bytes · 3 lines | Project configuration, source, or static asset |
| `lib/admin-audit.test.ts` | TypeScript · 2,880 bytes · 72 lines | Shared server, data, validation, or utility module<br>imports: vitest, mongodb, ./admin-audit, ./admin-bulk<br>functions/methods (14): L6 callback (inline callback)(); L7 callback (inline callback)(); L20 callback (inline callback)(); L24 callback (inline callback)(_, i); L27 callback (inline callback)(); L32 callback (inline callback)(); L36 callback (inline callback)(); L41 callback (inline callback)(); L47 callback (inline callback)(); L50 callback (inline callback)(); L54 callback (inline callback)(); L60 callback (inline callback)(); L61 async callback (inline callback)(); L62 async callback (inline callback)(id) |
| `lib/admin-audit.ts` | TypeScript · 2,735 bytes · 71 lines | Shared server, data, validation, or utility module<br>imports: node:crypto, mongodb<br>exports: sanitizeAuditValue, newCorrelationId, AdminAuditInput, recordAdminAudit<br>functions/methods (4): L13 function sanitizeAuditValue(value: unknown, depth = 0); L20 callback (inline callback)(item); L31 function newCorrelationId(); L50 async function recordAdminAudit(db: Db, input: AdminAuditInput) |
| `lib/admin-bulk.ts` | TypeScript · 2,366 bytes · 60 lines | Shared server, data, validation, or utility module<br>imports: mongodb<br>exports: MAX_BULK_ITEMS, BulkItemError, BulkIdsResult, parseBulkRequest, BulkItemResult, BulkSummary, runBulk<br>functions/methods (4): L14 function parseBulkRequest(body: unknown, max = MAX_BULK_ITEMS); L22 callback (inline callback)(id); L41 async function runBulk(ids: string[], handler: (id: string) => Promise<string \| void>); L58 callback (inline callback)(result) |
| `lib/admin-permissions.test.ts` | TypeScript · 3,501 bytes · 77 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./admin-permissions<br>functions/methods (13): L10 callback (inline callback)(); L11 callback (inline callback)(); L16 callback (inline callback)(); L20 callback (inline callback)(); L25 callback (inline callback)(); L32 callback (inline callback)(); L39 callback (inline callback)(); L42 callback (inline callback)(); L47 callback (inline callback)(); L51 callback (inline callback)(); L59 callback (inline callback)(); L64 callback (inline callback)(); L69 callback (inline callback)() |
| `lib/admin-permissions.ts` | TypeScript · 5,115 bytes · 145 lines | Shared server, data, validation, or utility module<br>exports: ADMIN_PERMISSIONS, AdminPermission, ADMIN_ROLES, AdminRole, ADMIN_ROLE_LABELS, ROLE_PERMISSIONS, DEFAULT_ADMIN_ROLE, AdminPrincipal, isAdminRole, isAdminPermission, resolveAdminRole, resolveAdminPermissions, hasAdminPermission, RoleChangeRequest, RoleChangeValidation, validateRoleChange<br>functions/methods (7): L65 function isAdminRole(value: unknown); L69 function isAdminPermission(value: unknown); L77 function resolveAdminRole(principal: AdminPrincipal); L85 function resolveAdminPermissions(principal: AdminPrincipal); L97 function hasAdminPermission(principal: AdminPrincipal, permission: AdminPermission); L114 function validateRoleChange(actor: AdminPrincipal & { id: string }, targetId: string, request: RoleChangeRequest); L136 callback (inline callback)(permission) |
| `lib/agent-subscriptions.ts` | TypeScript · 63,249 bytes · 1,281 lines | Shared server, data, validation, or utility module<br>imports: mongodb, @/lib/mongodb, @/lib/models, @/lib/notifications, @/lib/digital-showcases, @/lib/subscription-plan-catalog<br>exports: SUBSCRIPTION_COLLECTIONS, DEFAULT_PLAN_CATEGORIES, AgentSubscriptionError, parseObjectId, serializeMongoValue, ensureAgentSubscriptionIndexes, syncPlanCatalog, runAgentTransaction, initializeDefaultPlanCategories, validatePlanConfiguration, getAgentSubscriptionOverview, recordAgentAdminActivity, recordAgentQuotaTransaction, grantAssociateWelcomeBenefit, assignAgentPlan, updateAgentSubscription, setAgentAccountControls, adjustAgentCredits, reviewListingWithQuota, removeListingWithQuotaRefund, updateAssociateListingWithQuota, createAdminActivityLog, SubscriptionBillingCycle, SubscriptionPlanCode<br>functions/methods (57): L18 callback (inline callback)(plan); L30 callback (inline callback)(plan_code, index); L58 constructor(message: string, readonly status = 400, readonly code = "SUBSCRIPTION_ERROR"); L68 function parseObjectId(value: unknown, label = "ID"); L74 function serializeMongoValue(value: any); L79 callback (inline callback)([key, item]); L86 async function ensureAgentSubscriptionIndexes(db: Db); L142 callback (inline callback)(); L142 callback (inline callback)(error); L154 async function ensurePlanCatalog(db: Db); L156 callback (inline callback)(); L156 callback (inline callback)(error); L169 async function syncPlanCatalog(db: Db, actorId?: ObjectId); L232 async function runAgentTransaction(work: (db: Db, session: ClientSession) => Promise<T>); L237 callback (inline callback)(); L245 async function initializeDefaultPlanCategories(db: Db, actorId: ObjectId); L251 function validatePlanConfiguration(input: Record<string, any>); L274 callback (inline callback)(item); L308 callback (inline callback)(item: string); L317 function ownerMatch(agentId: ObjectId); L321 function dateOrNull(value: unknown); L327 async function getAgentSubscriptionOverview(db: Db, agentIdValue: unknown, includeInternal = false, includeHistory = true); L363 callback (inline callback)(lot); L367 callback (inline callback)(lot); L372 callback (inline callback)(lot); L377 callback (inline callback)(sum, lot); L378 callback (inline callback)(sum, lot); L379 callback (inline callback)(sum, lot); L380 callback (inline callback)(sum, lot); L392 callback (inline callback)({ admin_notes, assigned_by, ...item }); L393 callback (inline callback)({ note, actor_id, ...item }); L394 callback (inline callback)({ provider_reference, ...item }); L438 async function recordAgentAdminActivity(db: Db, session: ClientSession, input: { actorId: ObjectId agentId?: ObjectId entityType?: "agent" \| "subscription_plan" \| "listing" entityId?: string action: string not…); L468 async function recordAgentQuotaTransaction(db: Db, session: ClientSession, input: { agentId: ObjectId subscriptionId?: ObjectId \| null listingId?: ObjectId \| null creditLotId?: ObjectId \| null type: string source…); L499 async function grantAssociateWelcomeBenefit(agentIdValue: unknown); L503 async callback (inline callback)(db, session); L573 function computeExpiry(plan: any, start: Date, override?: unknown); L596 async function countPublishedListings(db: Db, agentId: ObjectId, session: ClientSession); L605 async function assignAgentPlan(input: { agentId: string planCode: SubscriptionPlanCode actorId: ObjectId note?: string customQuota?: number startsAt?: string expiresAt?: string \| null paymentId?: stri…); L621 async callback (inline callback)(db, session); L776 async function updateAgentSubscription(input: { agentId: string actorId: ObjectId action: "adjust_quota" \| "set_expiry" \| "reset_usage" planQuota?: number expiresAt?: string \| null note?: string }); L785 async callback (inline callback)(db, session); L835 async function setAgentAccountControls(input: { agentId: string actorId: ObjectId accountStatus?: "active" \| "inactive" \| "suspended" adminNotes?: string }); L842 async callback (inline callback)(db, session); L862 async function adjustAgentCredits(input: { agentId: string actorId: ObjectId action: "grant" \| "deduct" amount: number expiresAt?: string \| null note?: string idempotencyKey?: string }); L875 async callback (inline callback)(db, session); L923 callback (inline callback)(a, b); L928 callback (inline callback)(sum, lot); L994 async function refundListingQuota(db: Db, session: ClientSession, listing: any, actorId: ObjectId, reason: string); L1035 async function reviewListingWithQuota(input: { listingId: string action: "approve" \| "reject" notes?: string actorId: ObjectId }); L1042 async callback (inline callback)(db, session); L1086 callback (inline callback)(a, b); L1180 async function removeListingWithQuotaRefund(input: { listingId: string actorId: ObjectId agentId?: ObjectId \| null reason: string }); L1187 async callback (inline callback)(db, session); L1213 async function updateAssociateListingWithQuota(input: { listingId: string agentId: ObjectId body: Record<string, any> }); L1219 async callback (inline callback)(db, session); L1270 async function createAdminActivityLog(db: Db, session: ClientSession, input: { actorId: ObjectId agentId: ObjectId action: string note?: string before?: unknown after?: unknown }) |
| `lib/agreement-links.ts` | TypeScript · 2,214 bytes · 65 lines | Shared server, data, validation, or utility module<br>exports: UserType, AgreementDocument, AGREEMENT_DOCUMENTS, getAgreementsForUserType, getAgreementUrl, getAgreementName<br>functions/methods (4): L39 function getAgreementsForUserType(userType: UserType); L40 callback (inline callback)(doc); L44 function getAgreementUrl(agreementId: string); L56 function getAgreementName(agreementId: string) |
| `lib/api-auth.ts` | TypeScript · 1,072 bytes · 25 lines | Shared server, data, validation, or utility module<br>imports: next/server, @/lib/auth, @/lib/admin-permissions<br>exports: ApiAuthResult, requireAdminApi<br>functions/methods (2): L9 function deny(status: 401 \| 403, error: string); L17 async function requireAdminApi(permission?: AdminPermission) |
| `lib/api-client.ts` | TypeScript · 1,154 bytes · 51 lines | Shared server, data, validation, or utility module<br>exports: apiCall, get, post, put, del<br>functions/methods (5): L3 async function apiCall(endpoint: string, options: RequestInit = {}); L31 async function get(endpoint: string); L35 async function post(endpoint: string, body: any); L42 async function put(endpoint: string, body: any); L49 async function del(endpoint: string) |
| `lib/auth.ts` | TypeScript · 1,924 bytes · 73 lines | Shared server, data, validation, or utility module<br>imports: react, next/headers, mongodb, bcryptjs, @/lib/mongodb, @/lib/session-token<br>exports: User, getCurrentUser, requireAuth, requireAdmin, requireAssociate, hashPassword, verifyPassword<br>functions/methods (6): L22 async function loadCurrentUser(); L43 async function requireAuth(); L51 async function requireAdmin(); L59 async function requireAssociate(); L67 async function hashPassword(password: string); L71 async function verifyPassword(password: string, hash: string) |
| `lib/automatic-rewards.ts` | TypeScript · 10,439 bytes · 122 lines | Shared server, data, validation, or utility module<br>imports: mongodb, @/lib/agent-subscriptions, @/lib/reward-system, @/lib/mongodb, @/lib/notifications<br>exports: AUTOMATIC_REWARD_TASKS, seedAutomaticRewardTasks, creditAutomaticRewardsForEvent, creditAutomaticReward, getAutomaticRewardTasks<br>functions/methods (11): L15 async function seedAutomaticRewardTasks(db: Db, actorId: ObjectId); L17 callback (inline callback)(task); L24 async function qualifies(db: Db, rule: string, user: any); L51 async function creditAutomaticRewardsForEvent(userId: ObjectId, event: string); L54 callback (inline callback)(task); L57 async function creditAutomaticReward(userId: ObjectId, taskKey: string, sourceEvent: string); L60 async callback (inline callback)(db, session); L101 async function getAutomaticRewardTasks(db: Db, user: any); L106 callback (inline callback)(entry); L119 function profileProgress(user: any); L121 callback (inline callback)(_, index) |
| `lib/blog-auto-link.ts` | TypeScript · 7,149 bytes · 210 lines | Shared server, data, validation, or utility module<br>imports: mongodb<br>exports: PropertyCandidate, AutoLinkResult, injectPropertyLinks, fetchPropertyCandidates<br>functions/methods (11): L41 function getPropertyTypeSlug(propertyType: string); L45 callback (inline callback)(t); L50 function buildPropertyUrl(p: PropertyCandidate); L60 function buildPhrases(p: PropertyCandidate); L65 callback (inline callback)(v); L68 callback (inline callback)(a, b); L78 function isInsideProtectedTag(html: string, index: number); L99 callback (inline callback)(t); L111 function injectPropertyLinks(html: string, listings: PropertyCandidate[], maxLinks = 5); L174 async function fetchPropertyCandidates(mongoUrl: string); L200 callback (inline callback)(d) |
| `lib/category-faqs.ts` | TypeScript · 19,269 bytes · 257 lines | Shared server, data, validation, or utility module<br>imports: @/lib/models<br>exports: CategoryFAQ, CATEGORY_FAQS, getCategoryFAQs<br>functions/methods (2): L9 callback point(label: string, text: string); L255 function getCategoryFAQs(type: LandType) |
| `lib/cms.ts` | TypeScript · 114 bytes · 4 lines | Shared server, data, validation, or utility module<br>imports: v0-cms, @/v0-cms.config<br>exports: cms |
| `lib/cron-auth.test.ts` | TypeScript · 679 bytes · 16 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./cron-auth<br>functions/methods (4): L4 callback (inline callback)(); L5 callback (inline callback)(); L8 callback (inline callback)(); L12 callback (inline callback)() |
| `lib/cron-auth.ts` | TypeScript · 532 bytes · 9 lines | Shared server, data, validation, or utility module<br>imports: node:crypto<br>exports: isAuthorizedCronRequest<br>functions/methods (1): L4 function isAuthorizedCronRequest(authorizationHeader: string \| null, secret = process.env.CRON_SECRET) |
| `lib/dashboard-path.ts` | TypeScript · 189 bytes · 5 lines | Shared server, data, validation, or utility module<br>exports: dashboardPathFor<br>functions/methods (1): L1 function dashboardPathFor(userType: string) |
| `lib/db.ts` | TypeScript · 1,014 bytes · 34 lines | Shared server, data, validation, or utility module<br>imports: mongodb<br>exports: connectToDatabase, getDatabase<br>functions/methods (2): L8 async function connectToDatabase(); L31 async function getDatabase() |
| `lib/digital-showcases.ts` | TypeScript · 5,748 bytes · 115 lines | Shared server, data, validation, or utility module<br>imports: mongodb<br>exports: SHOWCASE_CREDITS_PER_PAGE, SHOWCASE_LISTING_STATUSES, ShowcaseSettings, DEFAULT_SHOWCASE_SETTINGS, resolveShowcaseSettings, getShowcaseSettings, showcaseBalance, transactionCredits, migrateShowcaseCreditScale, listingIsPublic, getPublicShowcase<br>functions/methods (10): L27 function resolveShowcaseSettings(doc: Record<string, any> \| null \| undefined); L30 callback (inline callback)(item: unknown); L43 async function getShowcaseSettings(db: Db, session?: ClientSession); L47 function showcaseBalance(subscription: Record<string, any> \| null \| undefined); L56 function transactionCredits(transaction: Record<string, any>); L63 function migrateShowcaseCreditScale(db: Db); L66 async callback (inline callback)(); L82 callback (inline callback)(error); L87 function listingIsPublic(listing: Record<string, any> \| null \| undefined); L95 async function getPublicShowcase(db: Db, slug: string) |
| `lib/email.ts` | TypeScript · 27,753 bytes · 717 lines | Shared server, data, validation, or utility module<br>imports: nodemailer<br>exports: getEmailTransporter, contactAdminTemplate, contactUserTemplate, propertyEnquiryAdminTemplate, propertyEnquiryUserTemplate, serviceEnquiryAdminTemplate, serviceEnquiryUserTemplate, quoteAdminTemplate, quoteUserTemplate, welcomeUserTemplate, newUserAdminTemplate, sellEnquiryAdminTemplate, sellEnquiryOwnerTemplate, sendEmail<br>functions/methods (15): L10 function getEmailTransporter(); L28 function emailWrapper(content: string, previewText?: string); L108 function contactAdminTemplate(data: { name: string email: string phone: string subject: string message: string }); L156 function contactUserTemplate(data: { name: string; subject: string }); L185 function propertyEnquiryAdminTemplate(data: { name: string email?: string phone: string message?: string property_name?: string property_slug?: string }); L246 function propertyEnquiryUserTemplate(data: { name: string property_name?: string property_slug?: string }); L289 function serviceEnquiryAdminTemplate(data: { name: string email: string phone: string service_name: string preferred_contact?: string message?: string }); L344 function serviceEnquiryUserTemplate(data: { name: string service_name: string }); L383 function quoteAdminTemplate(data: { name: string email: string phone: string serviceType: string propertyType: string roofSize?: string urgency?: string details?: string…; L450 function quoteUserTemplate(data: { name: string serviceType: string }); L480 function welcomeUserTemplate(data: { name: string email: string user_type: string }); L537 function newUserAdminTemplate(data: { name: string email: string phone: string user_type: string }); L582 function sellEnquiryAdminTemplate(data: { ownerName: string ownerEmail: string ownerPhone: string propertyType: string size: string sizeUnit: string location: string sta…; L653 function sellEnquiryOwnerTemplate(data: { ownerName: string propertyType: string size: string sizeUnit: string location: string state: string }); L687 async function sendEmail({ to, subject, html, }: { to: string \| string[] subject: string html: string }) |
| `lib/favorites-local.ts` | TypeScript · 1,647 bytes · 55 lines | Shared server, data, validation, or utility module<br>exports: LOCAL_FAVORITES_KEY, LocalFavorite, sanitizeLocalFavorites, toggleLocalFavorite, readLocalFavorites, writeLocalFavorites, clearLocalFavorites<br>functions/methods (8): L7 function isLocalFavorite(value: unknown); L12 function sanitizeLocalFavorites(input: unknown); L24 function toggleLocalFavorite(list: LocalFavorite[], item: LocalFavorite); L25 callback (inline callback)(entry); L28 callback (inline callback)(entry); L32 function readLocalFavorites(); L41 function writeLocalFavorites(list: LocalFavorite[]); L49 function clearLocalFavorites() |
| `lib/favorites.test.ts` | TypeScript · 1,637 bytes · 44 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./favorites, ./favorites-local<br>functions/methods (10): L3 callback (inline callback)(); L11 callback (inline callback)(); L12 callback (inline callback)(); L16 callback (inline callback)(); L22 callback (inline callback)(); L23 callback (inline callback)(_, i); L27 callback (inline callback)(); L33 callback (inline callback)(); L34 callback (inline callback)(); L40 callback (inline callback)() |
| `lib/favorites.ts` | TypeScript · 5,335 bytes · 157 lines | Shared server, data, validation, or utility module<br>imports: mongodb, @/lib/mongodb<br>exports: FAVORITES_COLLECTION, MAX_FAVORITES_PER_USER, MAX_MERGE_BATCH, isValidPropertyId, normalizePropertyIds, listFavoriteIds, listFavoriteProperties, AddFavoritesResult, addFavorites, removeFavorite<br>functions/methods (18): L10 function isValidPropertyId(value: unknown); L15 function normalizePropertyIds(input: unknown, max = MAX_MERGE_BATCH); L57 async function ensureIndexes(); L60 callback (inline callback)(db); L66 callback (inline callback)(error); L74 async function listFavoriteIds(userId: string); L83 callback (inline callback)(row); L87 async function listFavoriteProperties(userId: string); L94 callback (inline callback)(id); L97 callback (inline callback)(listing); L98 callback (inline callback)(id); L110 async function addFavorites(userId: string, propertyIds: string[]); L121 callback (inline callback)(row); L122 callback (inline callback)(id); L127 callback (inline callback)(id); L129 callback (inline callback)(listing); L139 callback (inline callback)(propertyId); L152 async function removeFavorite(userId: string, propertyId: string) |
| `lib/firebase.ts` | TypeScript · 1,093 bytes · 34 lines | Shared server, data, validation, or utility module<br>imports: firebase/app, firebase/auth<br>exports: isFirebaseConfigured, auth, googleProvider, default export |
| `lib/head-tag-activity.ts` | TypeScript · 968 bytes · 32 lines | Shared server, data, validation, or utility module<br>imports: mongodb<br>exports: recordHeadTagActivity<br>functions/methods (1): L8 async function recordHeadTagActivity(db: Db, input: { actorId: ObjectId action: "head_tag.created" \| "head_tag.updated" \| "head_tag.deleted" targetId: string before?: Record<string, unknown> after?: Record<…) |
| `lib/head-tag-validation.test.ts` | TypeScript · 5,781 bytes · 122 lines | Shared server, data, validation, or utility module<br>imports: vitest, @/lib/head-tag-validation<br>functions/methods (17): L8 callback (inline callback)(); L9 callback (inline callback)(); L27 callback (inline callback)(); L34 callback (inline callback)(); L46 callback (inline callback)(); L52 callback (inline callback)(); L67 callback (inline callback)(); L72 callback (inline callback)(); L78 callback (inline callback)(); L84 callback (inline callback)(); L90 callback (inline callback)(); L95 callback (inline callback)(); L100 callback (inline callback)(); L101 callback (inline callback)(); L106 callback (inline callback)(); L115 callback (inline callback)(); L116 callback (inline callback)() |
| `lib/head-tag-validation.ts` | TypeScript · 8,347 bytes · 189 lines | Shared server, data, validation, or utility module<br>exports: HEAD_TAG_TYPES, HeadTagType, MAX_HEAD_TAG_LENGTH, MAX_HEAD_TAG_DESCRIPTION_LENGTH, HeadTagValidation, validateHeadTagMarkup, isHeadTagSafeToRender, parseHeadTagType, parseHeadTagDescription<br>functions/methods (10): L58 function fail(error: string); L62 function isSafeUrl(value: string); L70 function isSafeCss(value: string); L74 function validateAttributes(tag: string, raw: string, mode: Mode); L83 callback (inline callback)(part); L107 function scan(html: string, allowed: ReadonlySet<string>, mode: Mode, names: string[], depth: number); L162 function validateHeadTagMarkup(input: unknown, mode: Mode = "strict"); L175 function isHeadTagSafeToRender(content: unknown); L179 function parseHeadTagType(value: unknown, fallback: HeadTagType = "meta"); L184 function parseHeadTagDescription(value: unknown) |
| `lib/help-articles.ts` | TypeScript · 2,695 bytes · 83 lines | Shared server, data, validation, or utility module<br>imports: mongodb, @/lib/help-content, @/lib/mongodb<br>exports: HELP_ARTICLES_COLLECTION, HelpArticleDoc, ensureHelpArticleIndexes, mergeHelpArticles, loadAllHelpArticles, loadHelpArticlesForRole<br>functions/methods (11): L27 function ensureHelpArticleIndexes(db: Db); L32 callback (inline callback)(); L33 callback (inline callback)(error); L41 function fromDoc(doc: HelpArticleDoc, isOverride: boolean); L44 callback (inline callback)(role); L60 function mergeHelpArticles(docs: HelpArticleDoc[]); L61 callback (inline callback)(article); L66 callback (inline callback)(left, right); L69 async function loadAllHelpArticles(); L80 async function loadHelpArticlesForRole(role: HelpRole); L82 callback (inline callback)(article) |
| `lib/help-content.ts` | TypeScript · 26,264 bytes · 415 lines | Shared server, data, validation, or utility module<br>exports: HELP_ROLES, HelpRole, HELP_ROLE_LABELS, HelpFaq, HelpArticle, resolveHelpRole, HELP_DASHBOARD_HREF, HELP_SUPPORT_HREF, DEFAULT_HELP_ARTICLES, helpArticleVisibleTo, searchHelpArticles<br>functions/methods (8): L33 function resolveHelpRole(userType: string \| undefined \| null); L60 callback a(role: HelpRole, category: string, slug: string, title: string, summary: string, steps: string[], extra: { faqs?: HelpFaq[]; related?: string[]; href?: string …; L394 callback (inline callback)(article, index); L404 function helpArticleVisibleTo(article: HelpArticle, role: HelpRole); L408 function searchHelpArticles(articles: HelpArticle[], query: string); L411 callback (inline callback)(article); L412 callback (inline callback)(faq); L413 callback (inline callback)(term) |
| `lib/i18n/google-api.ts` | TypeScript · 3,349 bytes · 93 lines | Shared server, data, validation, or utility module<br>exports: DEVANAGARI, LATIN_LETTERS, transliterateToHindi, translateTexts<br>functions/methods (16): L11 function transliterateToHindi(word: string); L17 callback (inline callback)(response); L18 callback (inline callback)(data); L23 callback (inline callback)(); L24 callback (inline callback)(result); L33 async function requestTranslation(text: string, from: string, to: string); L39 callback (inline callback)(segment: unknown[]); L42 async function translateChunk(texts: string[], from: string, to: string); L46 callback (inline callback)(part); L50 callback (inline callback)(text); L50 callback (inline callback)(); L53 function translateTexts(texts: string[], from: string, to: string); L57 callback (inline callback)(text); L61 callback (inline callback)(resolve); L83 callback (inline callback)(translated); L84 callback (inline callback)(text, index) |
| `lib/i18n/google-translate.ts` | TypeScript · 4,246 bytes · 127 lines | Shared server, data, validation, or utility module<br>imports: @/lib/i18n/shared<br>exports: hasGoogleTranslation, clearGoogleTranslation, translatePageTo<br>functions/methods (16): L20 function cookieDomains(); L28 function writeGoogleCookie(value: string \| null); L37 function hasGoogleTranslation(); L38 callback (inline callback)(entry); L41 function clearGoogleTranslation(); L47 function patchDomForTranslation(); L52 callback (inline callback)(this: Node, child: T); L58 callback (inline callback)(this: Node, node: T, reference: Node \| null); L64 function loadWidget(); L67 callback (inline callback)(resolve, reject); L75 callback (inline callback)(); L88 callback (inline callback)(); L99 function waitForHindiOption(); L100 callback (inline callback)(resolve, reject); L102 callback check(); L118 async function translatePageTo(lang: Exclude<Language, "en">) |
| `lib/i18n/hindi-typing.ts` | TypeScript · 4,263 bytes · 109 lines | Shared server, data, validation, or utility module<br>imports: @/lib/i18n/google-api<br>exports: startHindiTyping<br>functions/methods (9): L14 function fieldDescriptor(el: TextField); L18 function isEligible(target: EventTarget \| null); L29 function setNativeValue(el: TextField, value: string); L40 function findWordBefore(value: string, end: number); L47 async function replaceWord(el: TextField, word: string, start: number); L77 function handleInput(event: Event); L93 function handleBlur(event: FocusEvent); L100 function startHindiTyping(); L104 callback (inline callback)() |
| `lib/i18n/page-translator.ts` | TypeScript · 5,495 bytes · 144 lines | Shared server, data, validation, or utility module<br>imports: @/lib/i18n/google-api, @/lib/i18n/shared<br>exports: startPageTranslation<br>functions/methods (19): L13 callback needsTranslation(text); L15 callback needsTranslation(text); L18 function isSkipped(element: Element \| null); L24 function startPageTranslation(lang: Language, { textNodes }: { textNodes: boolean }); L32 callback schedule(); L36 callback queueText(node: Text); L44 callback queueAttribute(element: Element, name: string); L56 callback scan(root: Node); L63 callback (inline callback)(name); L68 callback (inline callback)(name); L69 callback (inline callback)(element); L70 callback (inline callback)(name); L78 async function flush(); L86 callback (inline callback)(node); L87 callback (inline callback)([element, names]); L87 callback (inline callback)(name); L94 callback (inline callback)(source, index); L118 callback (inline callback)(mutations); L139 callback (inline callback)() |
| `lib/i18n/shared.ts` | TypeScript · 334 bytes · 9 lines | Shared server, data, validation, or utility module<br>exports: Language, LANGUAGE_COOKIE, SUPPORTED_LANGUAGES, isLanguage<br>functions/methods (1): L7 function isLanguage(value: unknown) |
| `lib/imagekit.ts` | TypeScript · 2,027 bytes · 71 lines | Shared server, data, validation, or utility module<br>imports: crypto<br>exports: getImageKitAuthenticationParameters, uploadToImageKit, imagekit<br>functions/methods (2): L5 function getImageKitAuthenticationParameters(); L23 async function uploadToImageKit(file: Buffer \| string, fileName: string, folder = "countryroof") |
| `lib/import-export.ts` | TypeScript · 7,882 bytes · 308 lines | Shared server, data, validation, or utility module<br>imports: csv-parse/sync, xlsx<br>exports: ValidationResult, ImportValidationReport, VALIDATION_SCHEMAS, parseCSV, parseXLSX, validateRecord, generateValidationReport, generateCSVFromData, generateXLSXFromData<br>functions/methods (16): L135 function parseCSV(fileContent: string); L148 function parseXLSX(buffer: Buffer); L160 function validateRecord(record: any, entityType: keyof typeof VALIDATION_SCHEMAS, index: number); L200 function generateValidationReport(records: any[], entityType: keyof typeof VALIDATION_SCHEMAS); L210 callback (inline callback)(field); L220 callback (inline callback)(record, index); L234 callback (inline callback)(result); L243 callback (inline callback)(r); L252 callback (inline callback)(field); L263 callback (inline callback)(r); L268 function generateCSVFromData(data: any[], entityType: keyof typeof VALIDATION_SCHEMAS); L275 callback (inline callback)(record); L277 callback (inline callback)(header); L290 function generateXLSXFromData(data: any[], entityType: keyof typeof VALIDATION_SCHEMAS); L295 callback (inline callback)(record); L297 callback (inline callback)(header) |
| `lib/invoices.ts` | TypeScript · 21,373 bytes · 500 lines | Shared server, data, validation, or utility module<br>imports: node:fs/promises, node:path, mongodb, pdfkit, @/lib/agent-subscriptions<br>exports: INVOICE_COLLECTIONS, GSTIN_PATTERN, InvoiceCompanyProfile, EMPTY_COMPANY_PROFILE, InvoiceTaxSplit, InvoiceTax, InvoiceSnapshot, InvoiceError, normalizeCompanyProfile, getInvoiceCompanyProfile, isGstConfigured, computeInvoiceTax, financialYearLabel, formatInvoiceNumber, ensureInvoiceIndexes, issueInvoiceForPayment, serializeInvoice, renderInvoicePdf<br>functions/methods (26): L85 constructor(message: string, readonly status = 400, readonly code = "INVOICE_ERROR"); L91 function normalizeCompanyProfile(input: Partial<InvoiceCompanyProfile> \| null \| undefined); L93 callback text(value: unknown, max = 200); L100 callback (inline callback)(line); L115 async function getInvoiceCompanyProfile(db: Db); L120 function isGstConfigured(profile: InvoiceCompanyProfile); L124 callback normalizeState(value: string); L131 function computeInvoiceTax(input: { totalPaise: number profile: InvoiceCompanyProfile customerState: string }); L156 function financialYearLabel(date: Date); L163 function formatInvoiceNumber(prefix: string, financialYear: string, sequence: number); L167 async function ensureInvoiceIndexes(db: Db); L177 function validityLabel(plan: { billing_cycle?: string; duration_days?: number \| null }); L189 async function issueInvoiceForPayment(db: Db, paymentIdValue: ObjectId \| string); L257 async callback (inline callback)(txDb, session); L294 function serializeInvoice(invoice: Record<string, any>); L314 callback money(paise: number); L317 callback dateOnly(value: Date \| string \| null \| undefined); L329 async function loadLogo(); L338 async function renderInvoicePdf(invoice: Record<string, any>); L351 callback (inline callback)(chunk); L352 callback (inline callback)(resolve, reject); L353 callback (inline callback)(); L422 callback (inline callback)([label, value], index); L443 callback (inline callback)(col); L455 callback (inline callback)(col, i); L473 callback (inline callback)([label, value, strong]) |
| `lib/land-guides.ts` | TypeScript · 8,044 bytes · 108 lines | Shared server, data, validation, or utility module<br>exports: LandPolicyGuide, INDIAN_STATES, LAND_POLICY_GUIDES, STATE_LAND_PORTALS, getStateBySlug, getPolicyBySlug<br>functions/methods (4): L102 function getStateBySlug(slug: string); L103 callback (inline callback)(state); L106 function getPolicyBySlug(slug: string); L107 callback (inline callback)(policy) |
| `lib/land-records.test.ts` | TypeScript · 5,755 bytes · 118 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./land-records<br>functions/methods (19): L14 function plan(listing: Parameters<typeof planVerificationChange>[0]["listing"], target: Parameters<typeof planVerificationChange>[0]["target"], extra: { note?: string; visit?: boolean…); L18 callback (inline callback)(); L19 callback (inline callback)(); L27 callback (inline callback)(); L34 callback (inline callback)(); L37 callback (inline callback)(); L41 callback (inline callback)(); L42 callback (inline callback)(); L47 callback (inline callback)(); L51 callback (inline callback)(); L58 callback (inline callback)(); L59 callback (inline callback)(); L65 callback (inline callback)(); L70 callback (inline callback)(); L77 callback (inline callback)(); L83 callback (inline callback)(); L92 callback (inline callback)(); L102 callback (inline callback)(); L113 callback (inline callback)() |
| `lib/land-records.ts` | TypeScript · 13,043 bytes · 317 lines | Shared server, data, validation, or utility module<br>exports: MUTATION_STATUSES, MutationStatus, MUTATION_STATUS_LABELS, LandRecords, LandRecordsParse, parseLandRecords, ListingWriteBody, applyLandRecordInput, VERIFICATION_LEVELS, VerificationLevel, VERIFICATION_COPY, VERIFICATION_DISCLAIMER, VerificationHistoryEntry, VerificationState, isVerificationLevel, hasUploadedDocuments, documentsFingerprint, VerifiableListing, effectiveVerificationLevel, LevelChangeInput, LevelChangeResult, planVerificationChange, PublicVerification, publicVerification, sanitizePublicListing<br>functions/methods (14): L36 function cleanIdentifier(value: unknown, label: string); L47 function parseLandRecords(input: unknown); L92 function applyLandRecordInput(body: unknown); L160 function isVerificationLevel(value: unknown); L164 function levelIndex(level: VerificationLevel); L170 function uploadedDocumentUrls(documents: unknown); L173 callback (inline callback)([key, file]); L178 function hasUploadedDocuments(documents: unknown); L183 function documentsFingerprint(documents: unknown); L197 function effectiveVerificationLevel(listing: VerifiableListing); L221 function planVerificationChange(input: LevelChangeInput); L228 callback record(level: VerificationLevel); L277 function publicVerification(listing: VerifiableListing); L306 function sanitizePublicListing(listing: T) |
| `lib/land-types-content.ts` | TypeScript · 10,007 bytes · 243 lines | Shared server, data, validation, or utility module<br>imports: @/lib/models<br>exports: LandTypeContent, LAND_TYPE_CONTENT, LAND_TYPE_LIST, getLandTypeBySlug, getLandTypeLabel<br>functions/methods (4): L226 callback (inline callback)(t); L229 callback (inline callback)(acc, t); L236 function getLandTypeBySlug(slug: string); L241 function getLandTypeLabel(type: string) |
| `lib/lead-followups.test.ts` | TypeScript · 4,697 bytes · 114 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./lead-followups<br>functions/methods (20): L14 callback (inline callback)(); L15 callback (inline callback)(); L19 callback (inline callback)(); L24 callback (inline callback)(); L25 callback (inline callback)(); L31 callback (inline callback)(); L39 callback (inline callback)(); L40 callback (inline callback)(); L46 callback (inline callback)(); L53 callback (inline callback)(); L54 callback (inline callback)(); L63 callback (inline callback)(); L70 callback (inline callback)(); L75 callback (inline callback)(); L81 callback (inline callback)(); L90 callback (inline callback)(); L95 callback (inline callback)(); L103 callback (inline callback)(); L104 callback (inline callback)(); L108 callback (inline callback)() |
| `lib/lead-followups.ts` | TypeScript · 6,757 bytes · 156 lines | Shared server, data, validation, or utility module<br>exports: LEAD_STATUSES, LEAD_PRIORITIES, CONTACT_OUTCOMES, LeadStatusValue, LeadPriorityValue, ContactOutcome, FollowUpBucket, CLOSED_LEAD_STATUSES, OPEN_LEAD_STATUSES, MAX_NOTE_LENGTH, CONTACT_OUTCOME_LABELS, endOfTodayIST, getFollowUpBucket, buildFollowUpFilter, isFollowUpBucket, escapeRegex, clampInt, LeadUpdateResult, LeadUpdateParse, parseLeadUpdate<br>functions/methods (7): L28 function endOfTodayIST(now: Date); L35 function getFollowUpBucket(nextFollowUp: Date \| string \| null \| undefined, status: string \| undefined, now: Date = new Date()); L49 function buildFollowUpFilter(bucket: FollowUpBucket, now: Date = new Date()); L57 function isFollowUpBucket(value: unknown); L61 function escapeRegex(input: string); L65 function clampInt(raw: string \| null, fallback: number, min: number, max: number); L85 function parseLeadUpdate(body: unknown, now: Date = new Date()) |
| `lib/link-validator.test.ts` | TypeScript · 4,335 bytes · 146 lines | Shared server, data, validation, or utility module<br>imports: ./link-validator<br>functions/methods (18): L20 callback (inline callback)(); L21 callback (inline callback)(); L22 callback (inline callback)(); L27 callback (inline callback)(); L32 callback (inline callback)(); L37 callback (inline callback)(); L43 callback (inline callback)(); L49 callback (inline callback)(); L56 callback (inline callback)(); L57 callback (inline callback)(); L62 callback (inline callback)(); L67 callback (inline callback)(); L73 callback (inline callback)(); L74 callback (inline callback)(); L89 callback (inline callback)(); L90 callback (inline callback)(); L104 callback (inline callback)(); L105 callback (inline callback)() |
| `lib/link-validator.ts` | TypeScript · 4,123 bytes · 176 lines | Shared server, data, validation, or utility module<br>exports: FooterLink, LinkValidationResult, validateLink, getCorrectHref, validateFooterLinks, getBrokenLinks, getLinksReport<br>functions/methods (13): L73 function validateLink(href: string); L122 function getCorrectHref(href: string); L132 function validateFooterLinks(links: FooterLink[]); L133 callback (inline callback)(link); L141 function getBrokenLinks(links: FooterLink[]); L143 callback (inline callback)(link); L147 callback (inline callback)(link); L155 function getLinksReport(links: FooterLink[]); L164 callback (inline callback)(link); L171 callback (inline callback)(r); L172 callback (inline callback)(r); L173 callback (inline callback)(r); L174 callback (inline callback)(r) |
| `lib/listing-review-effects.ts` | TypeScript · 2,167 bytes · 52 lines | Shared server, data, validation, or utility module<br>imports: mongodb, @/lib/mongodb, @/lib/automatic-rewards, @/lib/notifications, @/lib/saved-searches, @/lib/agent-subscriptions<br>exports: applyListingReviewEffects<br>functions/methods (1): L14 async function applyListingReviewEffects(input: { result: ReviewResult action: "approve" \| "reject" notes: string listingId: string adminId: Parameters<typeof seedAutomaticRewardTasks>[1] }) |
| `lib/median-server.ts` | TypeScript · 223 bytes · 5 lines | Shared server, data, validation, or utility module<br>exports: isMedianUserAgent<br>functions/methods (1): L3 function isMedianUserAgent(userAgent: string \| null \| undefined) |
| `lib/median.ts` | TypeScript · 2,333 bytes · 71 lines | Shared server, data, validation, or utility module<br>imports: react<br>exports: AppPlatform, detectPlatform, useAppPlatform, hasMedianSocialLogin, medianSocialLogin<br>functions/methods (9): L7 function detectPlatform(); L18 callback noopSubscribe(); L18 callback (inline callback)(); L21 function useAppPlatform(); L22 callback (inline callback)(); L43 function hasMedianSocialLogin(provider: "google" \| "apple"); L48 function medianSocialLogin(provider: "google" \| "apple"); L49 callback (inline callback)(resolve, reject); L55 callback callback(response: MedianSocialResponse) |
| `lib/models.ts` | TypeScript · 18,670 bytes · 612 lines | Shared server, data, validation, or utility module<br>imports: mongodb<br>exports: COLLECTIONS, UserType, User, AgentAccountStatus, SubscriptionPlanCode, SubscriptionPlanStatus, SubscriptionBillingCycle, AgentSubscriptionStatus, SubscriptionPaymentStatus, SubscriptionPlan, AgentSubscription, DigitalShowcaseStatus, DigitalShowcase, AgentCreditLot, AgentQuotaTransaction, AgentSubscriptionPayment, AdminActivityLog, LAND_TYPES, LandType, LAND_TYPE_LABELS, AREA_UNITS, AreaUnit, OwnershipType, Facing, LandDocumentKey, LAND_DOCUMENT_TYPES, LandDocumentFile, ReviewStatus, Listing, Property, State, Category, Amenities, Seller, Builder, Facilities, Review, Ticket, News, LeadStatus, LeadSource, LeadPriority, Lead, LeadWithDetails, Testimonial, ReraRequestStatus, RERA_REQUEST_STATUSES, RERA_STATUS_LABELS, ReraApplicantType, RERA_APPLICANT_TYPE_LABELS, ReraRequestedDocument, ReraStageEvent, ReraRequest |
| `lib/modern-polyfill.js` | JavaScript · 241 bytes · 4 lines | Shared server, data, validation, or utility module |
| `lib/mongodb.ts` | TypeScript · 1,302 bytes · 40 lines | Shared server, data, validation, or utility module<br>imports: mongodb<br>exports: connectToDatabase, getDatabase, connectDB<br>functions/methods (5): L11 function connectToDatabase(); L24 callback (inline callback)(); L25 callback (inline callback)(error); L33 async function getDatabase(); L38 async function connectDB() |
| `lib/notifications.ts` | TypeScript · 3,471 bytes · 126 lines | Shared server, data, validation, or utility module<br>imports: mongodb, @/lib/safe-internal-href, @/lib/push<br>exports: NOTIFICATIONS_COLLECTION, NotificationType, CreateNotificationInput, NotificationRecord, getNotificationCollection, ensureNotificationIndexes, createUserNotification, notifyRoleUsers<br>functions/methods (7): L50 function getNotificationCollection(db: Db); L56 async function ensureNotificationIndexes(db: Db); L68 callback (inline callback)(); L69 callback (inline callback)(error); L78 async function createUserNotification(db: Db, userId: string, input: CreateNotificationInput, session?: ClientSession); L113 async function notifyRoleUsers(db: Db, role: "admin" \| "associate" \| "customer", input: CreateNotificationInput); L124 callback (inline callback)(recipient) |
| `lib/notify.ts` | TypeScript · 1,620 bytes · 43 lines | Shared server, data, validation, or utility module<br>imports: react, sonner<br>exports: NotifyKind, NotifyOptions, notify<br>functions/methods (7): L22 function show(kind: NotifyKind, title: ReactNode, options: NotifyOptions = {}); L36 callback success(title: ReactNode, options?: NotifyOptions); L37 callback error(title: ReactNode, options?: NotifyOptions); L38 callback warning(title: ReactNode, options?: NotifyOptions); L39 callback info(title: ReactNode, options?: NotifyOptions); L40 callback loading(title: ReactNode, options?: Pick<NotifyOptions, "description" \| "id">); L42 callback dismiss(id?: string \| number) |
| `lib/otp-auth/delivery-report.ts` | TypeScript · 2,454 bytes · 50 lines | Shared server, data, validation, or utility module<br>imports: crypto<br>exports: ParsedDeliveryReport, parseDeliveryReport, isAuthorizedReport<br>functions/methods (3): L12 function pickString(body: Record<string, unknown>, keys: string[]); L29 function parseDeliveryReport(body: unknown); L43 function isAuthorizedReport(request: Request) |
| `lib/otp-auth/errors.ts` | TypeScript · 5,106 bytes · 134 lines | Shared server, data, validation, or utility module<br>imports: ./providers/types, ./log<br>exports: OtpErrorCode, OTP_MESSAGES, OtpError, otpError, describeProviderError, otpErrorResponse<br>functions/methods (4): L57 constructor(message: string, readonly status: number, options: { code?: OtpErrorCode; retryAfterMs?: number; attemptsRemaining?: number } = {}); L70 function otpError(code: OtpErrorCode, status: number, options: { retryAfterMs?: number; attemptsRemaining?: number } = {}); L79 function describeProviderError(error: OtpProviderError); L98 function otpErrorResponse(error: unknown, requestId?: string) |
| `lib/otp-auth/index.ts` | TypeScript · 22,713 bytes · 629 lines | Shared server, data, validation, or utility module<br>imports: crypto, mongodb, @/lib/mongodb, @/lib/phone, ./errors, ./log, ./providers/airtel, ./providers/msg91, ./providers/twilio, ./providers/two-factor, ./providers/types<br>exports: OtpError, otpErrorResponse, OtpProviderError, newCorrelationId, OtpDeliveryState, OtpPurpose, OTP_TTL_MS, RESEND_COOLDOWN_MS, MAX_VERIFY_ATTEMPTS, OTP_CHALLENGES, OTP_RATE_LIMITS, OTP_USED_TOKENS, MAX_WIDGET_RESENDS, ChallengeDoc, getOtpProvider, hashIdentifier, ensureOtpIndexes, resetOtpIndexCacheForTests, StartedChallenge, startOtpChallenge, resendClientDrivenChallenge, consumeOtpChallenge, recordDeliveryReport, clientIp<br>functions/methods (23): L64 function providerByName(value: string \| undefined); L78 function getOtpProvider(); L80 callback (inline callback)(provider); L85 callback (inline callback)(provider); L89 function hashSecret(); L95 function hashCode(challengeId: ObjectId, code: string); L99 function hashIdentifier(value: string); L105 function ensureOtpIndexes(db: Db); L106 async callback (inline callback)(); L126 callback (inline callback)(error); L134 function resetOtpIndexCacheForTests(); L138 async function consumeRateLimit(db: Db, scope: string, key: string, limit: number, windowMs: number); L157 async function claimCooldown(db: Db, key: string, windowMs: number); L179 async function releaseCooldown(db: Db, key: string); L183 callback (inline callback)(); L197 async function startOtpChallenge(input: { phoneE164: string purpose: OtpPurpose ip: string deliver: boolean correlationId?: string }); L252 callback result(delivery: StartedChallenge["delivery"]); L375 async function confirmWidgetToken(db: Db, challenge: ChallengeDoc, accessToken: string, correlationId?: string); L390 callback (inline callback)(); L426 async function resendClientDrivenChallenge(input: { challengeId: unknown phoneE164: string purpose: OtpPurpose ip: string correlationId?: string }); L496 async function consumeOtpChallenge(input: { challengeId: unknown phoneE164: string purpose: OtpPurpose code?: unknown /** MSG91 widget access token; presented instead of…; L612 async function recordDeliveryReport(input: { provider: OtpProvider["name"] providerRef: string state: "DELIVERED" \| "DELIVERY_FAILED" providerCode?: string }); L626 function clientIp(request: Request) |
| `lib/otp-auth/log.ts` | TypeScript · 2,293 bytes · 79 lines | Shared server, data, validation, or utility module<br>imports: @/lib/phone<br>exports: OtpLogEvent, redactSecrets, sanitizeLogText, logOtpEvent, newCorrelationId<br>functions/methods (4): L44 function redactSecrets(text: string); L53 function sanitizeLogText(text: unknown, max = 200); L62 function logOtpEvent(input: OtpLogEvent); L77 function newCorrelationId() |
| `lib/otp-auth/providers/airtel-client.ts` | TypeScript · 6,699 bytes · 179 lines | Shared server, data, validation, or utility module<br>imports: ../log, ./airtel-spec, ./types<br>exports: sendViaAirtel<br>functions/methods (8): L20 function errorCode(error: unknown); L26 function isTimeout(error: unknown); L31 function classifyStatus(status: number); L42 async function readCapped(response: Response); L47 function parseJson(text: string); L61 async function sendViaAirtel(options: { spec: AirtelApiSpec config: AirtelConfig recipientE164: string message: string correlationId: string fetchImpl?: typeof fetch }); L114 callback (inline callback)(); L119 callback safeCode(code?: string) |
| `lib/otp-auth/providers/airtel-spec.ts` | TypeScript · 3,479 bytes · 92 lines | Shared server, data, validation, or utility module<br>imports: ./types<br>exports: AirtelConfig, AirtelSendInput, AirtelHttpRequest, AirtelHttpResponse, AirtelOutcome, AirtelApiSpec, airtelApiSpec<br>functions/methods (2): L82 method buildSendRequest(); L89 method interpretSendResponse() |
| `lib/otp-auth/providers/airtel.test.ts` | TypeScript · 11,948 bytes · 274 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./airtel, ./airtel-spec, ./types<br>functions/methods (58): L14 callback buildSendRequest({ config, recipientE164, message }); L29 callback interpretSendResponse({ json }); L64 function jsonResponse(body: unknown, status = 200); L68 function sendWith(fetchImpl: typeof fetch); L72 async function failure(fetchImpl: typeof fetch); L82 callback (inline callback)(); L84 callback (inline callback)(); L85 callback (inline callback)(); L86 callback (inline callback)(); L89 callback (inline callback)(); L94 callback (inline callback)(); L95 async callback (inline callback)(); L96 async callback (inline callback)(); L102 async callback (inline callback)(); L103 async callback (inline callback)(); L112 callback (inline callback)(); L120 async callback (inline callback)(_label, code, category); L121 async callback (inline callback)(); L128 callback (inline callback)(); L138 async callback (inline callback)(status, category, retryable); L139 async callback (inline callback)(); L146 async callback (inline callback)(); L147 async callback (inline callback)(); L152 async callback (inline callback)(); L155 callback classifyHttpFailure({ json }); L160 async callback (inline callback)(); L168 callback (inline callback)(); L169 async callback (inline callback)(); L171 async callback (inline callback)(); L177 async callback (inline callback)(); L179 async callback (inline callback)(); L184 async callback (inline callback)(); L186 async callback (inline callback)(); L192 callback (inline callback)(); L193 async callback (inline callback)(); L194 async callback (inline callback)(); L198 async callback (inline callback)(); L199 async callback (inline callback)(); L203 async callback (inline callback)(); L205 async callback (inline callback)(); L212 callback (inline callback)(); L213 callback (inline callback)(); L217 callback (inline callback)(); L224 async callback (inline callback)(); L233 callback (inline callback)(); L235 callback (inline callback)(); L237 callback (inline callback)(); L240 callback (inline callback)(); L241 callback (inline callback)(); L242 callback (inline callback)(); L246 async callback (inline callback)(); L247 callback (inline callback)(); L255 callback (inline callback)(); L256 async callback (inline callback)(); L258 callback (inline callback)(line); L259 callback (inline callback)(line); L261 async callback (inline callback)(); L263 async callback (inline callback)() |
| `lib/otp-auth/providers/airtel.ts` | TypeScript · 4,170 bytes · 113 lines | Shared server, data, validation, or utility module<br>imports: ../log, ./airtel-client, ./airtel-spec, ./types<br>exports: renderAirtelOtpMessage, readAirtelConfig, createAirtelProvider, airtelProvider<br>functions/methods (8): L28 function renderAirtelOtpMessage(code: string, template = process.env.AIRTEL_DLT_TEMPLATE_TEXT ?? ""); L36 function validateEndpoint(raw: string); L50 function readAirtelConfig(); L66 function createAirtelProvider(spec: AirtelApiSpec, fetchImpl?: typeof fetch); L72 method assertConfigured(); L82 async method send({ phoneE164, code, correlationId }); L95 method diagnostics(); L108 callback (inline callback)(note) |
| `lib/otp-auth/providers/msg91.ts` | TypeScript · 5,456 bytes · 123 lines | Shared server, data, validation, or utility module<br>imports: crypto, ./types<br>exports: MSG91_VERIFY_ACCESS_TOKEN_URL, isPlausibleAccessToken, hashAccessToken, msg91IdentifierFor, identifierMatchesPhone, verifyMsg91AccessToken, msg91Provider<br>functions/methods (9): L19 function isPlausibleAccessToken(value: unknown); L24 function hashAccessToken(token: string); L29 function msg91IdentifierFor(phoneE164: string); L34 function identifierMatchesPhone(verifiedIdentifier: string, phoneE164: string); L48 async function verifyMsg91AccessToken(accessToken: string); L74 callback (inline callback)(); L103 method assertConfigured(); L108 async method send(); L112 method diagnostics() |
| `lib/otp-auth/providers/twilio.ts` | TypeScript · 2,546 bytes · 68 lines | Shared server, data, validation, or utility module<br>imports: ./types<br>exports: twilioProvider<br>functions/methods (6): L9 function serviceUrl(path: string); L13 async function post(path: string, form: Record<string, string>); L31 method assertConfigured(); L36 async method send({ phoneE164 }); L44 callback (inline callback)(); L52 async method check({ phoneE164, code }) |
| `lib/otp-auth/providers/two-factor.ts` | TypeScript · 1,915 bytes · 47 lines | Shared server, data, validation, or utility module<br>imports: ./types<br>exports: twoFactorProvider<br>functions/methods (3): L14 method assertConfigured(); L20 async method send({ phoneE164, code }); L30 callback (inline callback)() |
| `lib/otp-auth/providers/types.ts` | TypeScript · 4,316 bytes · 125 lines | Shared server, data, validation, or utility module<br>exports: OtpProviderName, OtpErrorCategory, OtpDeliveryState, OtpProviderErrorDetails, OtpProviderError, providerError, OtpSendResult, OtpProviderDiagnostics, OtpProvider, PROVIDER_TIMEOUT_MS, missingEnv<br>functions/methods (4): L67 constructor(message: string, readonly kind: "config" \| "delivery" \| "unsupported", details: OtpProviderErrorDetails = {}); L83 function providerError(category: OtpErrorCategory, message: string, details: Omit<OtpProviderErrorDetails, "category"> = {}); L123 function missingEnv(names: string[]); L124 callback (inline callback)(name) |
| `lib/otp-auth/users.ts` | TypeScript · 1,266 bytes · 36 lines | Shared server, data, validation, or utility module<br>imports: mongodb, next/headers, @/lib/phone, @/lib/session-token<br>exports: findUsersByPhone, isOtpLoginEligible, setAuthSessionCookie<br>functions/methods (3): L7 async function findUsersByPhone(db: Db, phoneE164: string); L22 function isOtpLoginEligible(user: Record<string, unknown>); L26 async function setAuthSessionCookie(user: { _id: unknown; email?: string \| null }) |
| `lib/otp.ts` | TypeScript · 7,144 bytes · 192 lines | Shared server, data, validation, or utility module<br>imports: crypto<br>exports: normalizePhone, isValidIndianMobile, createVerificationToken, verifyVerificationToken, SendOtpResult, sendOtp, VerifyOtpResult, verifyOtp<br>functions/methods (8): L21 function getApiKey(); L26 function getSecret(); L34 function normalizePhone(phone: string); L41 function isValidIndianMobile(phone: string); L50 function createVerificationToken(phone: string); L61 function verifyVerificationToken(token: string, phone: string); L98 async function sendOtp(rawPhone: string); L146 async function verifyOtp(rawPhone: string, rawCode: string, sessionId: string) |
| `lib/phone.test.ts` | TypeScript · 2,156 bytes · 71 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./phone<br>functions/methods (10): L11 callback (inline callback)(); L19 callback (inline callback)(phone, expected); L34 callback (inline callback)(phone); L39 callback (inline callback)(); L40 callback (inline callback)(); L46 callback (inline callback)(); L53 callback (inline callback)(); L54 callback (inline callback)(); L60 callback (inline callback)(); L66 callback (inline callback)() |
| `lib/phone.ts` | TypeScript · 2,742 bytes · 71 lines | Shared server, data, validation, or utility module<br>exports: COUNTRY_DIAL_CODE, sanitizeIndianMobileInput, isValidIndianMobileInput, normalizePhoneE164, isIndianE164, legacyPhoneVariants, legacyPhoneNumberFor, maskPhone<br>functions/methods (7): L17 function sanitizeIndianMobileInput(raw: string); L25 function isValidIndianMobileInput(raw: string); L30 function normalizePhoneE164(rawPhone: unknown); L47 function isIndianE164(e164: string); L52 function legacyPhoneVariants(e164: string); L65 function legacyPhoneNumberFor(e164: string); L69 function maskPhone(e164: string) |
| `lib/property-compare.test.ts` | TypeScript · 2,126 bytes · 60 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./property-compare<br>functions/methods (9): L9 callback (inline callback)(); L10 callback (inline callback)(); L14 callback (inline callback)(); L20 callback (inline callback)(); L21 callback (inline callback)(); L27 callback (inline callback)(); L45 callback (inline callback)(); L50 callback (inline callback)(); L52 callback (inline callback)(row) |
| `lib/property-compare.ts` | TypeScript · 6,229 bytes · 160 lines | Shared server, data, validation, or utility module<br>exports: MAX_COMPARE, NOT_AVAILABLE, parseCompareIds, buildCompareUrl, ComparableProperty, toComparable, formatInr, pricePerUnit, CompareRow, buildCompareRows<br>functions/methods (29): L7 function parseCompareIds(value: string \| string[] \| null \| undefined); L18 function buildCompareUrl(ids: string[], origin = ""); L54 function positive(value: unknown); L58 function text(value: unknown); L62 function flag(value: unknown); L66 function toComparable(doc: Record<string, unknown>); L89 callback (inline callback)(key); L89 callback (inline callback)(key); L93 function formatInr(value: number); L97 function humanize(value: string); L98 callback (inline callback)(letter); L101 function yesNo(value: boolean \| null); L106 function pricePerUnit(property: ComparableProperty); L121 function buildCompareRows(properties: ComparableProperty[]); L122 callback row(key: string, label: string, read: (property: ComparableProperty) => string \| null); L125 callback (inline callback)(property); L129 callback (inline callback)(p); L136 callback (inline callback)(p); L143 callback (inline callback)(p); L147 callback (inline callback)(p); L148 callback (inline callback)(p); L149 callback (inline callback)(p); L150 callback (inline callback)(p); L151 callback (inline callback)(p); L152 callback (inline callback)(p); L155 callback (inline callback)(p); L156 callback (inline callback)(p); L157 callback (inline callback)(p); L158 callback (inline callback)(p) |
| `lib/property-validation.ts` | TypeScript · 1,512 bytes · 43 lines | Shared server, data, validation, or utility module<br>exports: PropertyValidationField, PropertyValidationError, validatePropertyRequiredFields, normalizePropertyRequiredFields<br>functions/methods (2): L8 function validatePropertyRequiredFields(input: unknown, existing?: Record<string, unknown> \| null); L37 function normalizePropertyRequiredFields(input: T) |
| `lib/push-click.test.ts` | TypeScript · 950 bytes · 21 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./push-click<br>functions/methods (5): L4 callback click(href: unknown); L6 callback (inline callback)(); L7 callback (inline callback)(); L11 callback (inline callback)(); L16 callback (inline callback)() |
| `lib/push-click.ts` | TypeScript · 415 bytes · 8 lines | Shared server, data, validation, or utility module<br>imports: @/lib/safe-internal-href<br>exports: getPushClickHref<br>functions/methods (1): L4 function getPushClickHref(event: unknown) |
| `lib/push.test.ts` | TypeScript · 3,387 bytes · 79 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./push<br>functions/methods (17): L6 function fakeDb(preferences?: { push?: boolean }); L8 callback (inline callback)(); L14 function jsonResponse(body: unknown, status = 200); L15 async callback (inline callback)(); L18 callback (inline callback)(); L19 callback (inline callback)(); L26 callback (inline callback)(); L31 callback (inline callback)(); L36 callback (inline callback)(); L37 callback (inline callback)(); L39 callback (inline callback)(); L41 callback (inline callback)(); L46 async callback (inline callback)(); L54 async callback (inline callback)(); L61 async callback (inline callback)(); L68 async callback (inline callback)(); L74 async callback (inline callback)() |
| `lib/push.ts` | TypeScript · 6,755 bytes · 136 lines | Shared server, data, validation, or utility module<br>imports: mongodb, @/lib/safe-internal-href<br>exports: PushPayload, PushResult, getPushCopy, buildOneSignalBody, sendPushNotification<br>functions/methods (7): L48 function getPushCopy(type: string); L52 function getAppBaseUrl(); L58 function buildOneSignalBody(userId: string, payload: PushPayload, appId: string, baseUrl = getAppBaseUrl()); L74 function maskId(userId: string); L78 async function pushAllowed(db: Db, userId: string); L92 async function sendPushNotification(db: Db, userId: string, payload: PushPayload, fetchImpl: typeof fetch = fetch); L112 callback (inline callback)() |
| `lib/rate-limit.test.ts` | TypeScript · 3,750 bytes · 91 lines | Shared server, data, validation, or utility module<br>imports: vitest, @/lib/rate-limit<br>functions/methods (12): L10 function memoryStore(); L14 async method increment(id: string); L28 callback (inline callback)(); L29 async callback (inline callback)(); L39 async callback (inline callback)(); L46 async callback (inline callback)(); L55 async callback (inline callback)(); L62 async callback (inline callback)(); L71 callback (inline callback)(); L72 callback (inline callback)(); L80 callback (inline callback)(); L86 callback (inline callback)() |
| `lib/rate-limit.ts` | TypeScript · 7,262 bytes · 173 lines | Shared server, data, validation, or utility module<br>imports: node:crypto, next/server, @/lib/mongodb<br>exports: RATE_LIMIT_COLLECTION, RateLimitRule, RateLimitPreset, RATE_LIMIT_PRESETS, RateLimitDecision, parseRule, resolvePreset, getClientIp, evaluateRateLimit, rateLimitResponse, enforceRateLimit<br>functions/methods (12): L59 function parseRule(raw: string \| undefined, fallback: RateLimitRule); L67 function resolvePreset(preset: RateLimitPreset, env: NodeJS.ProcessEnv = process.env); L76 function digest(value: string); L80 function getClientIp(headers: Pick<Headers, "get">); L85 async function consume(store: CounterStore, scope: string, key: string, rule: RateLimitRule, now: number); L100 async function evaluateRateLimit(store: CounterStore, preset: RateLimitPreset, input: { ip: string; identifier?: string }, now: number = Date.now()); L119 async function mongoStore(); L124 callback (inline callback)(); L125 callback (inline callback)(error); L131 async method increment(id, expiresAt); L142 function rateLimitResponse(retryAfterSeconds: number); L154 async function enforceRateLimit(request: { headers: Pick<Headers, "get"> }, preset: RateLimitPreset, options: { identifier?: string \| null } = {}) |
| `lib/razorpay-fulfillment.ts` | TypeScript · 3,756 bytes · 92 lines | Shared server, data, validation, or utility module<br>imports: mongodb, @/lib/agent-subscriptions, @/lib/invoices, @/lib/razorpay, @/lib/notifications<br>exports: fulfillRazorpaySubscriptionPayment<br>functions/methods (2): L7 async function fulfillRazorpaySubscriptionPayment(input: { db: Db paymentRecord: Record<string, any> paymentId: string }); L55 callback (inline callback)() |
| `lib/razorpay.ts` | TypeScript · 2,091 bytes · 55 lines | Shared server, data, validation, or utility module<br>imports: node:crypto, razorpay<br>exports: getRazorpayCredentials, createRazorpayOrder, getRazorpayPayment, verifyRazorpayCheckoutSignature, verifyRazorpayWebhookSignature<br>functions/methods (7): L4 function getRazorpayCredentials(); L11 function getRazorpayClient(); L17 async function createRazorpayOrder(input: { amountPaise: number currency: string receipt: string notes: Record<string, string> }); L35 async function getRazorpayPayment(paymentId: string); L41 function safeHexHmac(secret: string \| undefined, message: string, signature: string); L48 function verifyRazorpayCheckoutSignature(orderId: string, paymentId: string, signature: string); L53 function verifyRazorpayWebhookSignature(rawBody: string, signature: string) |
| `lib/reward-system.ts` | TypeScript · 9,604 bytes · 99 lines | Shared server, data, validation, or utility module<br>imports: mongodb, @/lib/agent-subscriptions, @/lib/mongodb<br>exports: RewardError, parseRewardId, ensureRewardIndexes, getAgentRewardOverview, approveRewardSubmission, adjustRewardPoints<br>functions/methods (8): L7 constructor(message: string, status = 400); L13 function parseRewardId(value: string); L18 async function ensureRewardIndexes(db: Db); L35 async function getAgentRewardOverview(db: Db, agentId: ObjectId); L50 async function approveRewardSubmission(submissionId: ObjectId, actorId: ObjectId, action: "approved" \| "rejected" \| "revision_requested", feedback = ""); L53 async callback (inline callback)(db, session); L81 async function adjustRewardPoints(agentId: ObjectId, actorId: ObjectId, action: "grant" \| "deduct", points: number, reason: string); L85 async callback (inline callback)(db, session) |
| `lib/safe-internal-href.ts` | TypeScript · 405 bytes · 14 lines | Shared server, data, validation, or utility module<br>exports: getSafeInternalHref<br>functions/methods (1): L3 function getSafeInternalHref(value: unknown) |
| `lib/saved-searches.test.ts` | TypeScript · 2,485 bytes · 53 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./saved-searches<br>functions/methods (11): L4 callback (inline callback)(); L5 callback (inline callback)(); L10 callback (inline callback)(); L18 callback (inline callback)(); L19 callback (inline callback)(); L27 callback (inline callback)(); L30 callback (inline callback)(); L34 callback (inline callback)(); L41 callback (inline callback)(); L46 callback (inline callback)(); L47 callback (inline callback)() |
| `lib/saved-searches.ts` | TypeScript · 11,728 bytes · 284 lines | Shared server, data, validation, or utility module<br>imports: mongodb, @/lib/mongodb, @/lib/notifications<br>exports: SAVED_SEARCHES_COLLECTION, SAVED_SEARCH_ALERTS_COLLECTION, MAX_SAVED_SEARCHES_PER_USER, SavedSearchFilters, normalizeSavedSearchFilters, normalizeSearchName, matchesSavedSearch, isPublicListing, SavedSearchRecord, serializeSavedSearch, listSavedSearches, createSavedSearch, updateSavedSearch, deleteSavedSearch, dispatchSavedSearchAlerts<br>functions/methods (28): L25 function normalizeSavedSearchFilters(input: unknown); L40 callback (inline callback)(item); L41 callback (inline callback)(item); L69 function normalizeSearchName(value: unknown); L75 function includes(haystack: unknown, needle: string); L79 function equalsIgnoreCase(a: unknown, b: string); L84 function matchesSavedSearch(filters: SavedSearchFilters, property: Record<string, unknown>); L85 callback text(key: string); L90 callback (inline callback)(field); L95 callback (inline callback)(field); L106 callback (inline callback)(item); L132 function isPublicListing(property: Record<string, unknown>); L152 async function ensureIndexes(); L155 async callback (inline callback)(db); L160 callback (inline callback)(error); L168 async function searches(); L173 function serializeSavedSearch(record: SavedSearchRecord); L184 async function listSavedSearches(userId: string); L190 async function createSavedSearch(userId: string, input: { name: string; filters: SavedSearchFilters; alerts_enabled: boolean }); L201 async function updateSavedSearch(userId: string, id: string, changes: { name?: string; filters?: SavedSearchFilters; alerts_enabled?: boolean }); L216 async function deleteSavedSearch(userId: string, id: string); L231 async function dispatchSavedSearchAlerts(listingId: string); L245 callback (inline callback)(search); L248 callback (inline callback)(search); L248 callback (inline callback)(id); L251 callback (inline callback)(id); L255 callback (inline callback)(user); L259 callback (inline callback)(user) |
| `lib/schema-markup-generator.ts` | TypeScript · 14,588 bytes · 466 lines | Shared server, data, validation, or utility module<br>exports: generateBlogSchema, generatePropertySchema, generateOrganizationSchema, generatePropertyBreadcrumbSchema, generateWebPageSchema, generateLocalBusinessSchema<br>functions/methods (10): L19 function generateBlogSchema(post: any, authorName: string); L84 callback (inline callback)(faq: FAQItem); L90 callback (inline callback)(faq: FAQItem); L144 function generatePropertySchema(property: any); L265 callback (inline callback)(amenity: string); L277 function generateOrganizationSchema(); L340 function generatePropertyBreadcrumbSchema(property: any, propertyTypeSlug: string, propertyTypeDisplayName: string); L383 function generateWebPageSchema(page: { title: string description: string url: string breadcrumbs?: Array<{ name: string; url: string }> }); L415 callback (inline callback)(item, index); L429 function generateLocalBusinessSchema() |
| `lib/schemas.ts` | TypeScript · 12,300 bytes · 503 lines | Shared server, data, validation, or utility module<br>imports: mongodb<br>exports: User, Property, State, Category, Amenities, Builder, Facilities, Review, Ticket, News, SectionProperty, HomepageSection, Developer, SEOPageSettings, Location |
| `lib/session-token.ts` | TypeScript · 1,767 bytes · 43 lines | Shared server, data, validation, or utility module<br>imports: crypto<br>exports: createSessionToken, verifySessionToken<br>functions/methods (3): L5 function getSecret(); L15 function createSessionToken(payload: { userId: unknown; email?: string \| null }); L26 function verifySessionToken(token: string \| undefined \| null) |
| `lib/site-visits.test.ts` | TypeScript · 6,639 bytes · 149 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./site-visits<br>functions/methods (26): L3 callback (inline callback)(); L20 callback (inline callback)(); L21 callback (inline callback)(); L25 callback (inline callback)(); L29 callback (inline callback)(); L36 callback (inline callback)(); L37 callback (inline callback)(); L41 callback (inline callback)(); L47 callback (inline callback)(); L52 callback (inline callback)(); L56 callback (inline callback)(); L62 callback (inline callback)(); L71 callback (inline callback)(); L77 callback (inline callback)(); L83 callback (inline callback)(); L90 callback (inline callback)(); L96 callback (inline callback)(); L102 callback (inline callback)(); L106 callback (inline callback)(); L111 callback (inline callback)(); L119 callback (inline callback)(); L120 callback (inline callback)(); L127 callback (inline callback)(); L134 callback (inline callback)(); L135 callback (inline callback)(); L143 callback (inline callback)() |
| `lib/site-visits.ts` | TypeScript · 18,490 bytes · 472 lines | Shared server, data, validation, or utility module<br>imports: mongodb, @/lib/notifications<br>exports: SITE_VISITS_COLLECTION, SITE_VISIT_TIME_ZONE, SITE_VISIT_SLOTS, SiteVisitSlot, SITE_VISIT_STATUSES, SiteVisitStatus, ACTIVE_VISIT_STATUSES, ASSOCIATE_VISIBLE_STATUSES, MIN_LEAD_HOURS, MAX_ADVANCE_DAYS, MAX_VISIT_NOTE_LENGTH, VisitActor, VisitAction, MAX_REJECTION_REASON_LENGTH, SiteVisit, slotToUtc, formatVisitDate, SlotValidation, validateVisitSlot, sanitizeVisitNote, sanitizeVisitPhone, TransitionResult, resolveTransition, isVisitAction, isParticipantAction, sanitizeRejectionReason, isDuplicateKeyError, ensureSiteVisitIndexes, getSiteVisitCollection, listAvailableSlots, VisitableListing, findVisitableListing, CreateVisitInput, CreateVisitResult, createSiteVisit, ApplyActionResult, applyVisitAction<br>functions/methods (31): L70 function slotToUtc(date: string, slot: string); L84 function formatVisitDate(date: Date \| string); L94 function validateVisitSlot(date: unknown, slot: unknown, now: Date = new Date()); L107 function sanitizeVisitNote(value: unknown); L113 function sanitizeVisitPhone(value: unknown); L123 function resolveTransition(status: SiteVisitStatus, action: VisitAction, actor: VisitActor, scheduledAt: Date, now: Date = new Date()); L130 callback deny(error: string); L168 function isVisitAction(value: unknown); L181 function isParticipantAction(value: unknown); L185 function sanitizeRejectionReason(value: unknown); L192 function isDuplicateKeyError(error: unknown); L198 async function ensureSiteVisitIndexes(db: Db); L210 callback (inline callback)(); L211 callback (inline callback)(error); L219 function getSiteVisitCollection(db: Db); L223 async function listAvailableSlots(db: Db, propertyId: string, date: string, now: Date = new Date()); L231 callback (inline callback)(visit); L233 callback (inline callback)(slot); L248 async function findVisitableListing(db: Db, propertyId: string); L282 async function createSiteVisit(db: Db, input: CreateVisitInput); L327 async function applyVisitAction(db: Db, visit: SiteVisit, action: VisitAction, actor: VisitActor, slot?: { scheduledAt: Date }, now: Date = new Date(), review?: { adminId: string; reason?: string }); L381 callback (inline callback)(v); L385 callback (inline callback)(v); L389 callback (inline callback)(v); L393 callback (inline callback)(v); L397 callback (inline callback)(v); L401 callback (inline callback)(v); L407 async function notifyVisitParties(db: Db, visit: SiteVisit, event: VisitAction \| "submitted", actor: VisitActor = "buyer"); L418 callback toBuyer(copy: VisitCopy); L420 callback toAdmins(copy: VisitCopy); L422 async callback toAssociate(copy: VisitCopy) |
| `lib/slug.ts` | TypeScript · 3,745 bytes · 108 lines | Shared server, data, validation, or utility module<br>imports: @/lib/i18n/google-api<br>exports: romanizeDevanagari, slugifyLatin, slugFromTextSync, toEnglishSlug<br>functions/methods (9): L35 function romanizeWord(word: string); L65 function romanizeDevanagari(text: string); L69 function slugifyLatin(text: string); L81 function fallbackSlug(); L86 function slugFromTextSync(text: string); L90 function withTimeout(promise: Promise<T>, fallback: T); L91 callback (inline callback)(resolve); L91 callback (inline callback)(); L95 async function toEnglishSlug(text: string) |
| `lib/social-auth.ts` | TypeScript · 2,759 bytes · 84 lines | Shared server, data, validation, or utility module<br>imports: firebase/auth, @/lib/firebase, @/lib/median<br>exports: SocialProvider, socialSignIn, dashboardPathFor<br>functions/methods (5): L16 async function firebaseSignIn(provider: SocialProvider); L37 callback (inline callback)(); L53 async function socialSignIn(provider: SocialProvider, userType?: "customer" \| "associate"); L75 callback (inline callback)(); L80 function dashboardPathFor(userType?: string) |
| `lib/subscription-plan-catalog.test.ts` | TypeScript · 2,545 bytes · 62 lines | Shared server, data, validation, or utility module<br>imports: vitest, ./subscription-plan-catalog<br>functions/methods (11): L12 callback (inline callback)(plan); L14 callback (inline callback)(); L15 callback (inline callback)(); L16 callback (inline callback)(plan); L26 callback (inline callback)(code, price, validity, listings, credits); L34 callback (inline callback)(); L44 callback (inline callback)(); L47 callback (inline callback)(plan); L47 callback (inline callback)(plan); L50 callback (inline callback)(); L55 callback (inline callback)() |
| `lib/subscription-plan-catalog.ts` | TypeScript · 8,865 bytes · 145 lines | Shared server, data, validation, or utility module<br>exports: PLAN_CATALOG_VERSION, PLAN_CONTENT_VERSION, SHOWCASE_COST_CREDITS, CATALOG_PLAN_CODES, CatalogPlanCode, LEGACY_PLAN_CODES, CatalogPlan, PLAN_CATALOG, planShowcaseCredits, planShowcasePages, formatPlanValidity, formatPlanPrice, formatListingAllowance, formatShowcaseAllowance<br>functions/methods (6): L103 function planShowcaseCredits(plan: PlanLike); L109 function planShowcasePages(plan: PlanLike); L117 function formatPlanValidity(plan: CyclePlan); L129 function formatPlanPrice(plan: { price_amount?: number \| null; currency?: string \| null; billing_cycle?: string \| null }); L135 function formatListingAllowance(plan: { unlimited_listings?: boolean; publishing_limit?: number \| null }); L140 function formatShowcaseAllowance(plan: PlanLike) |
| `lib/utils-api.ts` | TypeScript · 1,485 bytes · 67 lines | Shared server, data, validation, or utility module<br>imports: mongodb<br>exports: apiCall, generateSlug, validateEmail, formatPrice, formatDate, isValidObjectId<br>functions/methods (6): L3 async function apiCall(endpoint: string, method: "GET" \| "POST" \| "PUT" \| "DELETE" = "GET", body?: any); L29 function generateSlug(text: string); L38 function validateEmail(email: string); L43 function formatPrice(price: number); L52 function formatDate(date: Date \| string); L60 function isValidObjectId(id: string) |
| `lib/utils-db.ts` | TypeScript · 1,321 bytes · 49 lines | Shared server, data, validation, or utility module<br>imports: mongodb, ./db<br>exports: isValidObjectId, toObjectId, getDocumentById, getDocumentsWithPagination, createSlug<br>functions/methods (5): L5 function isValidObjectId(id: string); L10 function toObjectId(id: string); L15 async function getDocumentById(collection: string, id: string); L22 async function getDocumentsWithPagination(collection: string, filter: object = {}, page = 1, limit = 12); L42 function createSlug(text: string) |
| `lib/utils.ts` | TypeScript · 5,579 bytes · 150 lines | Shared server, data, validation, or utility module<br>imports: clsx, tailwind-merge<br>exports: cn, formatPriceToIndian, formatPriceRange, parsePriceFromIndian, BUDGET_RANGES, getBudgetRangeFromPrices, parseBudgetRange, getPropertyTypeSlug, isOfficeSpaceProperty, getPropertyUrl, getValidImageUrl<br>functions/methods (12): L4 function cn(...inputs: ClassValue[]); L9 function formatPriceToIndian(price: number \| undefined \| null); L35 function formatPriceRange(lowestPrice?: number \| null, maxPrice?: number \| null); L49 function parsePriceFromIndian(priceStr: string); L83 function getBudgetRangeFromPrices(minPrice?: string, maxPrice?: string); L89 function parseBudgetRange(budgetValue: string); L106 function getPropertyTypeSlug(propertyType?: string \| null); L110 callback (inline callback)(t); L120 function isOfficeSpaceProperty(propertyType?: string \| null); L123 callback (inline callback)(t); L126 function getPropertyUrl(property: { slug?: string \| null; _id: string; property_type?: string \| null }); L136 function getValidImageUrl(imageUrl?: string \| null, fallback: string = '/images/placeholder.jpg') |
| `llms.txt` | Text file · 7,076 bytes · 66 lines | Project configuration, source, or static asset |
| `md.md` | Markdown documentation · 3 bytes · 1 lines | Project documentation |
| `middleware.ts` | TypeScript · 3,216 bytes · 91 lines | Shared request middleware/proxy<br>imports: next/server<br>exports: middleware, config<br>functions/methods (1): L19 async function middleware(request: NextRequest) |
| `next.config.mjs` | JavaScript (ES module) · 9,566 bytes · 274 lines | Project/tool configuration or structured data<br>exports: default export<br>functions/methods (4): L95 method webpack(config); L105 async method headers(); L196 async method rewrites(); L207 async method redirects() |
| `package.json` | JSON data/config · 4,766 bytes · 152 lines | Project/tool configuration or structured data |
| `postcss.config.mjs` | JavaScript (ES module) · 144 bytes · 8 lines | Project/tool configuration or structured data<br>exports: default export |
| `property-detail.png` | PNG image · 507,394 bytes | Project configuration, source, or static asset |
| `property-details-section.png` | PNG image · 139,049 bytes | Project configuration, source, or static asset |
| `propety.json` | JSON data/config · 3,643 bytes · 100 lines | Project configuration, source, or static asset |
| `public/OneSignalSDKWorker.js` | JavaScript · 76 bytes · 1 lines | Publicly served asset or browser script |
| `public/apple-icon.png` | PNG image · 2,626 bytes | Publicly served asset or browser script |
| `public/apple-touch-icon-median.png` | PNG image · 18,052 bytes | Publicly served asset or browser script |
| `public/apple-touch-icon.png` | PNG image · 265,769 bytes | Publicly served asset or browser script |
| `public/banner-agricultural.webp` | WebP image · 150,848 bytes | Publicly served asset or browser script |
| `public/banner-all.webp` | WebP image · 151,280 bytes | Publicly served asset or browser script |
| `public/banner-commercial.webp` | WebP image · 167,352 bytes | Publicly served asset or browser script |
| `public/banner-farmland.webp` | WebP image · 192,466 bytes | Publicly served asset or browser script |
| `public/banner-industrial.webp` | WebP image · 192,994 bytes | Publicly served asset or browser script |
| `public/banner-residential.webp` | WebP image · 181,808 bytes | Publicly served asset or browser script |
| `public/banner-slide-1.png` | PNG image · 715,391 bytes | Publicly served asset or browser script |
| `public/banner-slide-2.png` | PNG image · 725,487 bytes | Publicly served asset or browser script |
| `public/banner-slide-3.png` | PNG image · 783,752 bytes | Publicly served asset or browser script |
| `public/banner-slide-4.png` | PNG image · 784,030 bytes | Publicly served asset or browser script |
| `public/banners/banner-agricultural.png` | PNG image · 2,179,938 bytes | Publicly served asset or browser script |
| `public/banners/banner-agricultural.webp` | WebP image · 150,848 bytes | Publicly served asset or browser script |
| `public/banners/banner-all.png` | PNG image · 2,203,657 bytes | Publicly served asset or browser script |
| `public/banners/banner-all.webp` | WebP image · 151,280 bytes | Publicly served asset or browser script |
| `public/banners/banner-commercial.png` | PNG image · 2,334,658 bytes | Publicly served asset or browser script |
| `public/banners/banner-commercial.webp` | WebP image · 167,352 bytes | Publicly served asset or browser script |
| `public/banners/banner-farmland.png` | PNG image · 2,316,628 bytes | Publicly served asset or browser script |
| `public/banners/banner-farmland.webp` | WebP image · 192,466 bytes | Publicly served asset or browser script |
| `public/banners/banner-industrial.png` | PNG image · 2,300,876 bytes | Publicly served asset or browser script |
| `public/banners/banner-industrial.webp` | WebP image · 192,994 bytes | Publicly served asset or browser script |
| `public/banners/banner-residential.png` | PNG image · 2,439,913 bytes | Publicly served asset or browser script |
| `public/banners/banner-residential.webp` | WebP image · 181,808 bytes | Publicly served asset or browser script |
| `public/banners/home-mob-banner-1.jpg` | JPEG image · 41,382 bytes | Publicly served asset or browser script |
| `public/banners/home-mob-banner-1.webp` | WebP image · 26,164 bytes | Publicly served asset or browser script |
| `public/banners/home-mob-banner-2.jpg` | JPEG image · 43,590 bytes | Publicly served asset or browser script |
| `public/banners/home-mob-banner-2.webp` | WebP image · 27,544 bytes | Publicly served asset or browser script |
| `public/banners/home-mob-banner-3.jpg` | JPEG image · 44,672 bytes | Publicly served asset or browser script |
| `public/banners/home-mob-banner-3.webp` | WebP image · 29,068 bytes | Publicly served asset or browser script |
| `public/banners/home-mob-banner-4.jpg` | JPEG image · 47,081 bytes | Publicly served asset or browser script |
| `public/banners/home-mob-banner-4.webp` | WebP image · 31,896 bytes | Publicly served asset or browser script |
| `public/banners/home-mob-banner-5.webp` | WebP image · 36,348 bytes | Publicly served asset or browser script |
| `public/banners/home-mob-banner-6.webp` | WebP image · 34,540 bytes | Publicly served asset or browser script |
| `public/banners/home-mob-banner-7.webp` | WebP image · 15,982 bytes | Publicly served asset or browser script |
| `public/banners/land-banner-1.png` | PNG image · 1,732,876 bytes | Publicly served asset or browser script |
| `public/banners/land-banner-2.png` | PNG image · 2,306,384 bytes | Publicly served asset or browser script |
| `public/banners/land-banner-3.png` | PNG image · 1,925,722 bytes | Publicly served asset or browser script |
| `public/banners/land-banner-4.png` | PNG image · 2,101,600 bytes | Publicly served asset or browser script |
| `public/blog-banner.jpg` | JPEG image · 82,550 bytes | Publicly served asset or browser script |
| `public/cozy-family-house.png` | PNG image · 851,462 bytes | Publicly served asset or browser script |
| `public/dwarka-expressway-gurugram-modern-properties.jpg` | JPEG image · 221,542 bytes | Publicly served asset or browser script |
| `public/executive-apartment-interior-luxury.jpg` | JPEG image · 109,270 bytes | Publicly served asset or browser script |
| `public/fav.png` | PNG image · 228,101 bytes | Publicly served asset or browser script |
| `public/favicon-16x16.png` | PNG image · 228,101 bytes | Publicly served asset or browser script |
| `public/favicon-32x32.png` | PNG image · 228,101 bytes | Publicly served asset or browser script |
| `public/favicon-64x64.png` | PNG image · 228,101 bytes | Publicly served asset or browser script |
| `public/favicon.ico` | ICO image · 112,796 bytes | Publicly served asset or browser script |
| `public/golf-course-extension-road-properties.jpg` | JPEG image · 155,691 bytes | Publicly served asset or browser script |
| `public/golf-course-road-gurugram-luxury-properties.jpg` | JPEG image · 151,044 bytes | Publicly served asset or browser script |
| `public/google2a84e53130347dd4.html` | HTML · 53 bytes · 1 lines | Publicly served asset or browser script |
| `public/google6f4a1e619e90c33a.html` | HTML · 54 bytes · 1 lines | Publicly served asset or browser script |
| `public/googlec8f150c9f14d99a9.html` | HTML · 54 bytes · 1 lines | Publicly served asset or browser script |
| `public/guides/bihar-bihar-bhumi-mutation-online-application-status-and-timelines-image-1.png` | PNG image · 926,107 bytes | Publicly served asset or browser script |
| `public/guides/bihar-how-to-buy-land-in-bihar-ownership-verification-registration-and-mutation-image-1.png` | PNG image · 1,490,401 bytes | Publicly served asset or browser script |
| `public/guides/bihar-land-registration-charges-in-bihar-2026-stamp-duty-and-fees-image-1.png` | PNG image · 1,482,345 bytes | Publicly served asset or browser script |
| `public/guides/bihar-new-circle-rates-in-bihar-2026-mvr-rules-and-online-valuation-image-1.png` | PNG image · 1,018,800 bytes | Publicly served asset or browser script |
| `public/guides/karnataka-how-to-check-karnataka-land-records-by-survey-number-bhoomi-rtc-guide-image-1.png` | PNG image · 959,384 bytes | Publicly served asset or browser script |
| `public/guides/karnataka-how-to-check-land-details-and-registration-charges-in-karnataka-image-1.png` | PNG image · 871,502 bytes | Publicly served asset or browser script |
| `public/guides/karnataka-land-conversion-in-karnataka-rules-application-and-status-image-1.png` | PNG image · 1,141,414 bytes | Publicly served asset or browser script |
| `public/guides/karnataka-land-value-in-karnataka-guidance-value-market-price-and-online-valuation-image-1.png` | PNG image · 1,006,667 bytes | Publicly served asset or browser script |
| `public/guides/punjab-punjab-land-measurement-units-marla-kanal-bigha-and-acre-image-1.png` | PNG image · 997,209 bytes | Publicly served asset or browser script |
| `public/guides/punjab-types-of-land-in-punjab-soil-land-use-and-revenue-records-image-1.png` | PNG image · 984,217 bytes | Publicly served asset or browser script |
| `public/guides/uttar-pradesh-how-to-check-bhu-naksha-in-up-online-plot-maps-and-khasra-details-image-1.png` | PNG image · 1,397,227 bytes | Publicly served asset or browser script |
| `public/guides/uttar-pradesh-how-to-check-land-records-and-registry-charges-in-uttar-pradesh-image-1.png` | PNG image · 1,255,126 bytes | Publicly served asset or browser script |
| `public/guides/uttar-pradesh-land-use-change-in-uttar-pradesh-section-80-rules-and-approval-process-image-1.png` | PNG image · 1,724,285 bytes | Publicly served asset or browser script |
| `public/home-banner-1.jpg` | JPEG image · 118,899 bytes | Publicly served asset or browser script |
| `public/home-banner-1.webp` | WebP image · 72,920 bytes | Publicly served asset or browser script |
| `public/home-banner-2.jpg` | JPEG image · 137,846 bytes | Publicly served asset or browser script |
| `public/home-banner-2.webp` | WebP image · 87,838 bytes | Publicly served asset or browser script |
| `public/home-banner-3.jpg` | JPEG image · 142,888 bytes | Publicly served asset or browser script |
| `public/home-banner-3.webp` | WebP image · 93,232 bytes | Publicly served asset or browser script |
| `public/home-banner-4.jpg` | JPEG image · 169,253 bytes | Publicly served asset or browser script |
| `public/home-banner-4.webp` | WebP image · 124,100 bytes | Publicly served asset or browser script |
| `public/home-banner-5.webp` | WebP image · 93,360 bytes | Publicly served asset or browser script |
| `public/home-banner-6.webp` | WebP image · 73,952 bytes | Publicly served asset or browser script |
| `public/home-banner-7.webp` | WebP image · 83,210 bytes | Publicly served asset or browser script |
| `public/icon-dark-32x32.png` | PNG image · 585 bytes | Publicly served asset or browser script |
| `public/icon-light-32x32.png` | PNG image · 566 bytes | Publicly served asset or browser script |
| `public/icon.svg` | SVG image · 1,304 bytes · 26 lines | Publicly served asset or browser script |
| `public/icons/icon-192.jpeg` | JPEG image · 228,101 bytes | Publicly served asset or browser script |
| `public/icons/icon-192.png` | PNG image · 18,863 bytes | Publicly served asset or browser script |
| `public/icons/icon-512.jpeg` | JPEG image · 228,101 bytes | Publicly served asset or browser script |
| `public/icons/icon-512.png` | PNG image · 74,292 bytes | Publicly served asset or browser script |
| `public/images/associate-card-farmland.webp` | WebP image · 102,638 bytes | Publicly served asset or browser script |
| `public/images/fav.png` | PNG image · 12,819 bytes | Publicly served asset or browser script |
| `public/images/hero-farmland-banner.png` | PNG image · 2,065,212 bytes | Publicly served asset or browser script |
| `public/images/land/abadi-hero.png` | PNG image · 519,671 bytes | Publicly served asset or browser script |
| `public/images/land/agricultural-hero.png` | PNG image · 2,074,619 bytes | Publicly served asset or browser script |
| `public/images/land/commercial-hero.png` | PNG image · 1,677,466 bytes | Publicly served asset or browser script |
| `public/images/land/farmland-hero.png` | PNG image · 1,752,983 bytes | Publicly served asset or browser script |
| `public/images/land/industrial-hero.png` | PNG image · 1,798,053 bytes | Publicly served asset or browser script |
| `public/images/land/residential-hero.png` | PNG image · 1,998,874 bytes | Publicly served asset or browser script |
| `public/images/land/vacant-hero.png` | PNG image · 2,045,128 bytes | Publicly served asset or browser script |
| `public/images/logo.png` | PNG image · 96,198 bytes | Publicly served asset or browser script |
| `public/images/state-guides/bihar-mahabodhi.png` | PNG image · 2,079,124 bytes | Publicly served asset or browser script |
| `public/images/state-guides/gujarat.png` | PNG image · 1,585,700 bytes | Publicly served asset or browser script |
| `public/images/state-guides/haryana.png` | PNG image · 1,961,998 bytes | Publicly served asset or browser script |
| `public/images/state-guides/karnataka.png` | PNG image · 1,899,967 bytes | Publicly served asset or browser script |
| `public/images/state-guides/maharashtra.png` | PNG image · 2,051,937 bytes | Publicly served asset or browser script |
| `public/images/state-guides/punjab.png` | PNG image · 1,584,955 bytes | Publicly served asset or browser script |
| `public/images/state-guides/rajasthan.png` | PNG image · 2,000,156 bytes | Publicly served asset or browser script |
| `public/images/state-guides/tamil-nadu.png` | PNG image · 1,938,943 bytes | Publicly served asset or browser script |
| `public/images/state-guides/telangana.png` | PNG image · 1,815,019 bytes | Publicly served asset or browser script |
| `public/images/state-guides/uttar-pradesh.png` | PNG image · 1,675,012 bytes | Publicly served asset or browser script |
| `public/img/img215.jpg` | JPEG image · 122,591 bytes | Publicly served asset or browser script |
| `public/img/img228.jpg` | JPEG image · 646,194 bytes | Publicly served asset or browser script |
| `public/img/img232.jpg` | JPEG image · 319,261 bytes | Publicly served asset or browser script |
| `public/img/img238.jpg` | JPEG image · 78,792 bytes | Publicly served asset or browser script |
| `public/img/img241.jpg` | JPEG image · 99,435 bytes | Publicly served asset or browser script |
| `public/img/img256.jpg` | JPEG image · 65,428 bytes | Publicly served asset or browser script |
| `public/img/img288.jpg` | JPEG image · 200,071 bytes | Publicly served asset or browser script |
| `public/img/img291.jpg` | JPEG image · 541,871 bytes | Publicly served asset or browser script |
| `public/img/img294.jpg` | JPEG image · 304,953 bytes | Publicly served asset or browser script |
| `public/img/img351.jpg` | JPEG image · 207,574 bytes | Publicly served asset or browser script |
| `public/img/img359.jpg` | JPEG image · 133,099 bytes | Publicly served asset or browser script |
| `public/img/img385.jpg` | JPEG image · 657,822 bytes | Publicly served asset or browser script |
| `public/img/img388.jpg` | JPEG image · 270,187 bytes | Publicly served asset or browser script |
| `public/img/img389.jpg` | JPEG image · 680,467 bytes | Publicly served asset or browser script |
| `public/img/img390.jpg` | JPEG image · 8,321 bytes | Publicly served asset or browser script |
| `public/img/img394.jpg` | JPEG image · 939,606 bytes | Publicly served asset or browser script |
| `public/img/img397.jpg` | JPEG image · 110,918 bytes | Publicly served asset or browser script |
| `public/img/img400.jpg` | JPEG image · 741,591 bytes | Publicly served asset or browser script |
| `public/img/img403.jpg` | JPEG image · 750,544 bytes | Publicly served asset or browser script |
| `public/img/img404.jpg` | JPEG image · 126,098 bytes | Publicly served asset or browser script |
| `public/img/img408.jpg` | JPEG image · 821,487 bytes | Publicly served asset or browser script |
| `public/img/img411.jpg` | JPEG image · 261,259 bytes | Publicly served asset or browser script |
| `public/img/img419.jpg` | JPEG image · 186,268 bytes | Publicly served asset or browser script |
| `public/img/img431.jpg` | JPEG image · 211,807 bytes | Publicly served asset or browser script |
| `public/img/img441.jpg` | JPEG image · 335,956 bytes | Publicly served asset or browser script |
| `public/img/img442.jpg` | JPEG image · 316,644 bytes | Publicly served asset or browser script |
| `public/img/img443.jpg` | JPEG image · 287,560 bytes | Publicly served asset or browser script |
| `public/img/img444.jpg` | JPEG image · 319,596 bytes | Publicly served asset or browser script |
| `public/img/img461.jpg` | JPEG image · 255,079 bytes | Publicly served asset or browser script |
| `public/img/img463.jpg` | JPEG image · 11,356 bytes | Publicly served asset or browser script |
| `public/img/img469.jpg` | JPEG image · 717,337 bytes | Publicly served asset or browser script |
| `public/img/img472.jpg` | JPEG image · 264,023 bytes | Publicly served asset or browser script |
| `public/img/img478.jpg` | JPEG image · 13,121 bytes | Publicly served asset or browser script |
| `public/img/img482.jpg` | JPEG image · 312,480 bytes | Publicly served asset or browser script |
| `public/img/img483.jpg` | JPEG image · 210,459 bytes | Publicly served asset or browser script |
| `public/img/img484.jpg` | JPEG image · 275,134 bytes | Publicly served asset or browser script |
| `public/img/img491.jpg` | JPEG image · 609,800 bytes | Publicly served asset or browser script |
| `public/img/img492.jpg` | JPEG image · 290,498 bytes | Publicly served asset or browser script |
| `public/img/img495.jpg` | JPEG image · 224,727 bytes | Publicly served asset or browser script |
| `public/img/img498.jpg` | JPEG image · 137,932 bytes | Publicly served asset or browser script |
| `public/img/img501.jpg` | JPEG image · 574,899 bytes | Publicly served asset or browser script |
| `public/img/img504.jpg` | JPEG image · 919,642 bytes | Publicly served asset or browser script |
| `public/img/img507.jpg` | JPEG image · 456,675 bytes | Publicly served asset or browser script |
| `public/img/img510.jpg` | JPEG image · 49,580 bytes | Publicly served asset or browser script |
| `public/img/img513.jpg` | JPEG image · 952,293 bytes | Publicly served asset or browser script |
| `public/img/img517.jpg` | JPEG image · 103,879 bytes | Publicly served asset or browser script |
| `public/img/img519.jpg` | JPEG image · 48,472 bytes | Publicly served asset or browser script |
| `public/img/img522.jpg` | JPEG image · 139,176 bytes | Publicly served asset or browser script |
| `public/img/img523.jpg` | JPEG image · 17,566 bytes | Publicly served asset or browser script |
| `public/img/img527.jpg` | JPEG image · 252,455 bytes | Publicly served asset or browser script |
| `public/img/img531.jpg` | JPEG image · 301,499 bytes | Publicly served asset or browser script |
| `public/img/img534.jpg` | JPEG image · 572,396 bytes | Publicly served asset or browser script |
| `public/img/img537.jpg` | JPEG image · 216,664 bytes | Publicly served asset or browser script |
| `public/img/img540.jpg` | JPEG image · 350,394 bytes | Publicly served asset or browser script |
| `public/img/img541.jpg` | JPEG image · 129,905 bytes | Publicly served asset or browser script |
| `public/img/img609.jpg` | JPEG image · 50,609 bytes | Publicly served asset or browser script |
| `public/img/img677.jpg` | JPEG image · 65,432 bytes | Publicly served asset or browser script |
| `public/img/img747.jpg` | JPEG image · 33,455 bytes | Publicly served asset or browser script |
| `public/img/img817.jpg` | JPEG image · 46,419 bytes | Publicly served asset or browser script |
| `public/img/img853.jpg` | JPEG image · 393,024 bytes | Publicly served asset or browser script |
| `public/img/img860.jpg` | JPEG image · 562,046 bytes | Publicly served asset or browser script |
| `public/img/img863.jpg` | JPEG image · 535,701 bytes | Publicly served asset or browser script |
| `public/img/img866.jpg` | JPEG image · 112,114 bytes | Publicly served asset or browser script |
| `public/img/img869.jpg` | JPEG image · 181,517 bytes | Publicly served asset or browser script |
| `public/img/img9.jpg` | JPEG image · 55,450 bytes | Publicly served asset or browser script |
| `public/indian-businessman-portrait.png` | PNG image · 1,158,449 bytes | Publicly served asset or browser script |
| `public/indian-businesswoman-portrait.png` | PNG image · 750,210 bytes | Publicly served asset or browser script |
| `public/land-plot-aerial-view.jpg` | JPEG image · 334,223 bytes | Publicly served asset or browser script |
| `public/land-types/abadi.png` | PNG image · 519,671 bytes | Publicly served asset or browser script |
| `public/land-types/agricultural.png` | PNG image · 2,137,712 bytes | Publicly served asset or browser script |
| `public/land-types/commercial.png` | PNG image · 2,080,381 bytes | Publicly served asset or browser script |
| `public/land-types/farmland.png` | PNG image · 2,231,498 bytes | Publicly served asset or browser script |
| `public/land-types/industrial.png` | PNG image · 2,023,401 bytes | Publicly served asset or browser script |
| `public/land-types/na-plot.png` | PNG image · 2,027,562 bytes | Publicly served asset or browser script |
| `public/land-types/residential.png` | PNG image · 2,455,571 bytes | Publicly served asset or browser script |
| `public/llms.txt` | Text file · 7,076 bytes · 66 lines | Publicly served asset or browser script |
| `public/locations/dwarka-expressway.jpg` | JPEG image · 231,025 bytes | Publicly served asset or browser script |
| `public/locations/golf-course-extension.jpg` | JPEG image · 167,471 bytes | Publicly served asset or browser script |
| `public/locations/golf-course-road.jpg` | JPEG image · 212,195 bytes | Publicly served asset or browser script |
| `public/locations/manesar.jpg` | JPEG image · 269,953 bytes | Publicly served asset or browser script |
| `public/locations/new-gurgaon.jpg` | JPEG image · 252,812 bytes | Publicly served asset or browser script |
| `public/locations/nh-48.jpg` | JPEG image · 175,311 bytes | Publicly served asset or browser script |
| `public/locations/sohna.jpg` | JPEG image · 251,979 bytes | Publicly served asset or browser script |
| `public/locations/southern-peripheral-road.jpg` | JPEG image · 179,983 bytes | Publicly served asset or browser script |
| `public/logo.png` | PNG image · 74,292 bytes | Publicly served asset or browser script |
| `public/luxury-modern-real-estate-property-aerial-view-wit.jpg` | JPEG image · 293,826 bytes | Publicly served asset or browser script |
| `public/luxury-penthouse-interior-modern-design.jpg` | JPEG image · 115,981 bytes | Publicly served asset or browser script |
| `public/luxury-penthouse-interior.png` | PNG image · 720,478 bytes | Publicly served asset or browser script |
| `public/modern-apartment-living.png` | PNG image · 716,857 bytes | Publicly served asset or browser script |
| `public/modern-city-skyline.png` | PNG image · 1,033,760 bytes | Publicly served asset or browser script |
| `public/modern-luxury-property-aerial-view.jpg` | JPEG image · 189,285 bytes | Publicly served asset or browser script |
| `public/modern-luxury-property-exterior-sunset.jpg` | JPEG image · 93,511 bytes | Publicly served asset or browser script |
| `public/modern-luxury-villa-exterior-pool.jpg` | JPEG image · 174,779 bytes | Publicly served asset or browser script |
| `public/modern-luxury-villa.png` | PNG image · 957,030 bytes | Publicly served asset or browser script |
| `public/modern-office-building.png` | PNG image · 699,330 bytes | Publicly served asset or browser script |
| `public/modern-residential-apartment.png` | PNG image · 831,233 bytes | Publicly served asset or browser script |
| `public/new-gurgaon-properties-development.jpg` | JPEG image · 297,153 bytes | Publicly served asset or browser script |
| `public/new-slide-1.png` | PNG image · 715,391 bytes | Publicly served asset or browser script |
| `public/new-slide-2.png` | PNG image · 736,182 bytes | Publicly served asset or browser script |
| `public/new-slide-3.png` | PNG image · 791,857 bytes | Publicly served asset or browser script |
| `public/new-slide-4.png` | PNG image · 792,387 bytes | Publicly served asset or browser script |
| `public/nh-48-highway-properties-gurugram.jpg` | JPEG image · 242,349 bytes | Publicly served asset or browser script |
| `public/og-image.png` | PNG image · 1,721,212 bytes | Publicly served asset or browser script |
| `public/open-book-knowledge.png` | PNG image · 759,294 bytes | Publicly served asset or browser script |
| `public/placeholder-logo.png` | PNG image · 568 bytes | Publicly served asset or browser script |
| `public/placeholder-logo.svg` | SVG image · 3,208 bytes · 1 lines | Publicly served asset or browser script |
| `public/placeholder-user.jpg` | JPEG image · 1,635 bytes | Publicly served asset or browser script |
| `public/placeholder.jpg` | JPEG image · 1,064 bytes | Publicly served asset or browser script |
| `public/placeholder.svg` | SVG image · 3,253 bytes · 1 lines | Publicly served asset or browser script |
| `public/professional-indian-business-executive-portrait.jpg` | JPEG image · 93,829 bytes | Publicly served asset or browser script |
| `public/regions/haryana.png` | PNG image · 2,156,148 bytes | Publicly served asset or browser script |
| `public/regions/maharashtra.png` | PNG image · 2,218,329 bytes | Publicly served asset or browser script |
| `public/regions/mp.png` | PNG image · 1,914,110 bytes | Publicly served asset or browser script |
| `public/regions/punjab.png` | PNG image · 1,988,025 bytes | Publicly served asset or browser script |
| `public/regions/rajasthan.png` | PNG image · 1,836,413 bytes | Publicly served asset or browser script |
| `public/regions/up.png` | PNG image · 1,918,316 bytes | Publicly served asset or browser script |
| `public/sohna-road-gurugram-properties.jpg` | JPEG image · 266,075 bytes | Publicly served asset or browser script |
| `public/southern-peripheral-road-gurugram-properties.jpg` | JPEG image · 175,285 bytes | Publicly served asset or browser script |
| `public/testimonials/1.png` | PNG image · 13,799 bytes | Publicly served asset or browser script |
| `public/testimonials/2.png` | PNG image · 16,739 bytes | Publicly served asset or browser script |
| `public/testimonials/3.png` | PNG image · 16,049 bytes | Publicly served asset or browser script |
| `public/testimonials/4.png` | PNG image · 17,210 bytes | Publicly served asset or browser script |
| `public/videos/ashiana-aaroham.mp4` | MP4 video · 829,258 bytes | Publicly served asset or browser script |
| `public/videos/elie-saab.mp4` | MP4 video · 573,968 bytes | Publicly served asset or browser script |
| `public/videos/gic-manesar.mp4` | MP4 video · 883,068 bytes | Publicly served asset or browser script |
| `public/videos/signature-sarvam.mp4` | MP4 video · 646,570 bytes | Publicly served asset or browser script |
| `public/videos/silverglades-the-legacy-sector-63a-gurgaon.mp4` | MP4 video · 840,780 bytes | Publicly served asset or browser script |
| `public/videos/sobha-crescent-sector-63a-gurgaon.mp4` | MP4 video · 847,181 bytes | Publicly served asset or browser script |
| `public/videos/sunteck-oceonpolis.mp4` | MP4 video · 1,098,082 bytes | Publicly served asset or browser script |
| `public/videos/tarc-Ishva.mp4` | MP4 video · 846,542 bytes | Publicly served asset or browser script |
| `public/village-cta-bg.png` | PNG image · 2,303,055 bytes | Publicly served asset or browser script |
| `public/village-fields-texture.png` | PNG image · 2,458,624 bytes | Publicly served asset or browser script |
| `scripts/find-agent-refs.py` | Python · 748 bytes · 23 lines | Maintenance or migration script<br>functions (1): L6 def matches(path) |
| `scripts/find-agent-substrings.py` | Python · 502 bytes · 13 lines | Maintenance or migration script |
| `scripts/migrate-to-land2land.mjs` | JavaScript (ES module) · 2,817 bytes · 87 lines | Maintenance or migration script<br>imports: mongodb<br>functions/methods (3): L34 async function main(); L40 callback (inline callback)(c); L84 callback (inline callback)(err) |
| `scripts/replace-agent-with-associate.py` | Python · 1,323 bytes · 37 lines | Maintenance or migration script |
| `styles/blog-content.css` | CSS stylesheet · 3,510 bytes · 193 lines | Global or feature-level stylesheet |
| `styles/globals.css` | CSS stylesheet · 4,353 bytes · 125 lines | Global or feature-level stylesheet |
| `tailwind.config.ts` | TypeScript · 2,857 bytes · 96 lines | Project/tool configuration or structured data<br>imports: tailwindcss<br>exports: default export |
| `test-db-connection.ts` | TypeScript · 964 bytes · 34 lines | Project configuration, source, or static asset<br>imports: dotenv, mongodb<br>functions/methods (2): L8 async function testConnection(); L23 callback (inline callback)(c) |
| `tsconfig.json` | JSON data/config · 695 bytes · 41 lines | Project/tool configuration or structured data |
| `v0-cms.config.ts` | TypeScript · 559 bytes · 24 lines | v0-cms collection configuration<br>imports: zod, v0-cms/config<br>exports: default export |
| `vercel.json` | JSON data/config · 164 bytes · 6 lines | Project/tool configuration or structured data |
| `vitest.config.ts` | TypeScript · 779 bytes · 14 lines | Project/tool configuration or structured data<br>imports: node:url, vitest/config<br>exports: default export |

## Reading the reference

- Search the file-by-file table by path, exported name, or function/method signature; the preceding tree shows hierarchy.
- Use the page route, API endpoint, collection, and environment variable indexes to jump from a URL, endpoint, data store, or configuration name to the files that implement it.
- `L<number>` is the source line at generation time and will change as files are edited.
- Imports are shown as written. This is not a resolved dependency graph, runtime call graph, or execution trace.
- Access levels in the API index and static signatures do not establish authorization, validation, persistence, or side effects. Read the implementation and callers to verify runtime behavior.
- Refresh the reference after structural/API changes so its file list, line numbers, and symbol inventory remain current.
