# Tentoes Network Worldwide project handoff

**Status as of 2 December 2026:** Phase 1 is deployed for client review. The review includes the brand site, sample storefront, simulated checkout, and staff dashboard. The public sales launch still needs an approved catalogue, delivery policies, a staging payment test, and Tentoes-owned production services.

## Start here

| Destination | What it is for |
| --- | --- |
| [Live review site](https://tentoesnetwork.com/) | Primary brand domain serving the review build (`www.tentoesnetwork.com` and `10toes-review.pages.dev` redirect here). |
| [Collection](https://tentoesnetwork.com/shop) | Start here for the shopping demo, compact category/colour filters, rack, and display-currency selector. |
| [Embedded AI Try-On](https://tentoesnetwork.com/shop/footprint-graphic-tee) | Owner-controlled AI Try-On embedded directly on enabled product pages with silhouette photo guides. |
| [Staff sign-in](https://tentoesnetwork.com/admin/login) | Private access to the hosted review admin. Get the temporary password from Weezie separately. |
| [GitHub repository](https://github.com/weezie001/Tentoes-) | Source of the application. The default branch is `main`. |

On Weezie’s Mac, `~/Downloads/tentoes/phase-one` is the repository root. The parent `~/Downloads/tentoes` folder also holds the project brief, proposal, and early prototypes. Open `phase-one` to work on the deployed product.

The same Next.js, React, and TypeScript app serves the store and staff workspace. Manage the review and its storage from the Cloudflare dashboard. The sales environment adds PostgreSQL for inventory and orders, Paystack for payments, and Cloudflare Email for outbound messages.

## The product and its scope

Tentoes is building a fashion-led creative network. The store and campaigns introduce the brand. Later releases give creatives a way to show work, find each other, publish content, and attend Tentoes events. The brand language is “Wear Confidence. Build Community. Create Without Limits.”

The original `Tentoes map.pdf` describes the long-term vision. The later two-page phased proposal at `output/pdf/Tentoes-1800000-Phased-Proposal.pdf` defines the smaller release sequence. The map places AI Try-On in Phase 1. The starter Try-On Studio is now included as a private, in-browser garment preview; the hosted generative model and production fitting provider remain a separately configured upgrade. Motion in the rack and hero is part of the visual experience.

| Phase | Scope in the phased proposal | Status |
| --- | --- | --- |
| 1 · Brand and store | Brand site, catalogue, bag, Paystack checkout, and basic product and order management. The current site also has About, Contact, Journal, lookbook, and a campaign archive. | Client review is live. Paystack and email code are in the repo. Staging and live sales still need provider configuration and end-to-end acceptance. |
| 2 · Creative Connect | Creator profiles, portfolios, contact links, and a searchable directory. | Planned. The Phase 1 home page introduces the community concept. |
| 3 · Tentoes Studio | Tentoes staff manage video uploads and the public can watch videos. | Planned. |
| 4 · Events | Listings, paid tickets, and basic QR check-in. | Planned. |

The wider brief also covers Confidence Stories, the Collaboration Hub, Dream Board, challenges, creator matching, advanced AI features, live streaming, a mobile app, and the global community map. Confirm the scope of any of those features before scheduling them. The proposal also treats creator self-uploads, comments, playlists, and membership as separate upgrades. Use the proposal for commercial terms, and use the client’s latest approval to decide when to start a release.

## How to show the current build

1. Open the home page. Scroll through the logo reveal to the rack. Hover, focus, or tap a garment to turn it forward, then select **View garment**. These are campaign views. Use **Collection** for shopping.
2. Open **AI Try-On**, use the sample image or upload a front-facing photo, choose a piece, and select **Create preview**. Adjust scale and vertical position, then save the look or copy its share link. The photo stays in the browser.
3. Open a sample product in the collection, select an available size, add it to the bag, and continue to checkout. Staff can change review stock, names, and prices.
4. Choose a delivery area. The seeded areas are Lagos Mainland, Lagos Island, and Abuja. The review autofills sample contact details. Select **Continue to test payment** and try a successful or failed result.
5. Sign in to the staff dashboard and go to **Orders** to find the test order. Successful orders can move through fulfilment. The catalogue, delivery areas, and test checkout toggle are under **Catalogue** and **Delivery and sales**.
6. Pick another **Display currency** next to the bag. Check the product price, bag, and checkout summary. Select **Auto** to return to the country-based default.

Review payments are simulated. The hosted review keeps the order’s items and totals for the demo and discards contact and address fields. The staff dashboard uses sample data, and public inquiries from the review link to Instagram. Local rehearsal settings, hosted review edits, and production settings each live in their own storage.

## Display currency and payment currency

The storefront infers a default from Cloudflare’s request country code. Nigeria shows NGN, the US shows USD, the UK shows GBP, and supported euro countries show EUR. Canada, Ghana, Kenya, and South Africa show CAD, GHS, KES, and ZAR. An unknown country uses NGN. A shopper can change the display or choose **Auto**. The `tentoes_currency` cookie holds a manual selection for up to one year.

Foreign display prices are estimates marked with `≈`. The server reads a small table of NGN reference rates from Frankfurter and caches it. The storefront falls back to NGN if the required rate is unavailable or more than seven days old. A currency switch applies to the existing bag and leaves its selected products intact. The source publishes reference rates. [Frankfurter API documentation](https://frankfurter.dev/).

Staff set base prices and delivery fees in naira. The catalogue and order tables use integer kobo. `/api/quote` computes authoritative subtotals, delivery fees, and totals in kobo. The checkout summary shows the exact NGN amount alongside any foreign estimate. Paystack initialization, payment verification, test payment, receipts, and staff order amounts use NGN. Delivery availability comes from the store’s delivery areas. [Paystack supported currencies](https://paystack.com/docs/api/#supported-currency).

Charging customers in another currency is a separate change to pricing, delivery, and payment settlement. If Tentoes wants it, confirm the merchant account’s enabled currencies and international-card approval, the settlement account, and refund rules. Then store currency with each order and verify it in payment callbacks. [Paystack international payments guide](https://support.paystack.com/en/articles/2130690).

## Run and test the project locally

Use Node.js 22 or newer and pnpm 11. From the repository root, install the pinned dependencies and start the rehearsal.

```sh
pnpm install --frozen-lockfile
pnpm review
```

- Storefront opens at `http://127.0.0.1:3090`. Staff sign-in is at `/admin/login`. The local sign-in page shows its own rehearsal password.
- The rehearsal runs embedded PostgreSQL via PGlite and seeds its catalogue when the database is empty. Its default data folder is `.local/review`, and the database listener uses port `55448`. Override `TENTOES_REVIEW_PORT`, `TENTOES_REVIEW_DB_PORT`, and `TENTOES_REVIEW_DATA` to run another copy using separate data.
- While the rehearsal is running, run `pnpm test:review` in a second terminal with the same port settings. It exercises public pages and media, protected admin routes, stock reservations, authoritative totals, simulated payment outcomes, idempotency, receipt jobs, and webhook signature checks.
- Run `pnpm typecheck` and `pnpm build` before publishing changes. `pnpm review --production` serves the local Next.js build after `pnpm build`. `pnpm cf:build` prepares the Cloudflare Worker bundle using your Wrangler configuration.
- Local **Auto** uses NGN when Cloudflare country metadata is absent. Use the manual picker to check formats, then verify automatic detection on the Workers build. Unavailable rate service responses should leave the store and checkout usable in naira.

## Where to change things

| Area | Files and entry points |
| --- | --- |
| Homepage and animation | [`app/(store)/page.tsx`](<app/(store)/page.tsx>) defines the section order. [`components/logo-opening.tsx`](components/logo-opening.tsx) controls the two-sided fade and slide, scroll-linked typing, and the portrait’s parallax. [`components/campaign-motion.tsx`](components/campaign-motion.tsx) drives the separate Project Worldwide sequence on larger screens. |
| Rack and editorial | [`components/rack.tsx`](components/rack.tsx), [`components/home-editorial.tsx`](components/home-editorial.tsx), [`components/lookbook.tsx`](components/lookbook.tsx), and [`lib/editorial.ts`](lib/editorial.ts) hold garment views, stories, image credits, the campaign reel link, and the drop-updates link. |
| Styling and imagery | [`app/global.css`](app/global.css) and the CSS in [`app/(store)`](<app/(store)>) define the black storefront, selective light text and accent colours, responsive layout, and motion fallbacks. [`public/media`](public/media/) holds the served assets. The current hero uses `campaign/opening-portrait.jpg` under `opening-logo.png`. The repo also contains `opening-frames/`, extracted from the supplied video. The hero currently renders the portrait. |
| Catalogue and availability | [`lib/catalogue.ts`](lib/catalogue.ts) returns products, delivery zones, and sales mode. [`lib/review-catalogue.json`](lib/review-catalogue.json) is the starter sample data. [`lib/review-store.ts`](lib/review-store.ts) loads and saves hosted review edits. |
| Currency | [`lib/currency.ts`](lib/currency.ts) maps countries and formats amounts. [`lib/exchange-rates.ts`](lib/exchange-rates.ts) reads the Cloudflare country and cookie, then gets reference rates. [`components/store-currency.tsx`](components/store-currency.tsx) renders the header picker and display amounts. |
| AI Try-On | [`app/(store)/try-on/page.tsx`](<app/(store)/try-on/page.tsx>), [`components/try-on-studio.tsx`](components/try-on-studio.tsx), [`components/try-on-silhouette.tsx`](components/try-on-silhouette.tsx), [`lib/try-on.ts`](lib/try-on.ts), [`lib/tryon-provider.ts`](lib/tryon-provider.ts), [`lib/tryon-jobs.ts`](lib/tryon-jobs.ts), and [`app/api/try-on`](app/api/try-on/). Catalogue-driven garment slots (`upper_body`, `lower_body`, `full_body`, `headwear`, `footwear`, `accessory`), dynamic SVG silhouette photo guides, size-aware clothing-only Gemini/OpenAI/FASHN/fal.ai adapters, hash caching per size/body profile, ephemeral R2 `tryon-tmp/` storage (add a 1-day lifecycle rule), rate limits, staff kill switch/daily cap, outfit layering, before/after compare, saved looks, and direct Add to Bag. |
| Bag and checkout | [`components/bag.tsx`](components/bag.tsx), [`components/checkout.tsx`](components/checkout.tsx), [`lib/quotes.ts`](lib/quotes.ts), and [`lib/orders.ts`](lib/orders.ts). The bag stores variant IDs and quantities locally. The server recalculates price, delivery, and availability at quote time and again at checkout. |
| Review orders | [`lib/review-orders.ts`](lib/review-orders.ts) uses conditional R2 writes for repeat-safe order creation, payment results, and fulfilment changes. `/checkout/rehearsal/[id]` is the simulator. `/orders/[id]` uses a signed receipt link. |
| Staff workspace | Routes under [`app/admin`](app/admin/) and [`lib/auth.ts`](lib/auth.ts). The hosted review uses a password and signed staff cookie, plus a Cloudflare login rate limiter. Production password verification uses its own `ADMIN_PASSWORD_HASH`. |
| Live commerce and email | [`schema`](schema/), [`lib/db.ts`](lib/db.ts), [`lib/paystack.ts`](lib/paystack.ts), and [`lib/email.ts`](lib/email.ts). PostgreSQL handles catalogue, inventory holds, orders, inquiries, and the email outbox. Paystack webhooks and the scheduled maintenance job reconcile transactions. [`worker.ts`](worker.ts) is the OpenNext wrapper and scheduled entry point. |

Keep the rack immediately after the hero, with the two-sided logo reveal, portrait, no spring bounce, and a reduced-motion fallback. Keep the homepage populated with campaign content, the lookbook, Journal and community introduction. The rack uses CSS perspective and cutout images. Inventory belongs to the catalogue. Use current product photos and confirmed variants for retail listings.

## Cloudflare deployment and review operations

The temporary review lives in Weezie’s Cloudflare account. In **Workers & Pages**, `10toes-review` is the Pages project that owns the branded hostname and `tentoes-review` is the Worker running the app. The Pages gateway calls the Worker via the `TENTOES_REVIEW` service binding. The Worker serves the same app even with its `workers.dev` URL disabled. The retired Arteec-branded review hostname returns 404. Keep the Worker’s `workers_dev` and `preview_urls` settings set to `false` for subsequent deployments. [Cloudflare service bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/).

```mermaid
flowchart LR
    Visitor[Storefront or staff browser] --> Pages[10toes-review Pages address]
    Pages -->|TENTOES_REVIEW service binding| Worker[tentoes-review Worker]
    Worker --> App[Next.js through OpenNext]
    App --> R2[Private R2 review storage]
    App --> Rates[Reference exchange rates]
```

| Review configuration | Current setup |
| --- | --- |
| Pages gateway | [`cloudflare/review-address`](cloudflare/review-address/) contains the tiny `_worker.js` and Pages binding config. Routine app changes deploy to `tentoes-review`. Update the Pages project when its gateway or binding changes. |
| Worker environment | `TENTOES_ENV=client-review` and `APP_ORIGIN=https://tentoesnetwork.com`. Keep the exact HTTPS origin with no trailing slash. `WORKER_SELF_REFERENCE` points at `tentoes-review`. Custom domains `tentoesnetwork.com` and `www.tentoesnetwork.com` are bound directly to the Worker. |
| Review storage | Both `REVIEW_ORDERS` and `PRODUCT_MEDIA` bind to the private `tentoes-review-orders` bucket. `orders/` has a seven-day expiration rule. `settings/store.json` persists staff catalogue and delivery edits and the test checkout setting. Product uploads use separate object keys. |
| Review limits | `REVIEW_RATE_LIMIT` is configured for 35 requests per minute and `REVIEW_LOGIN_RATE_LIMIT` for eight per minute. Keep each binding’s namespace consistent across redeploys. |
| Worker secrets | The review uses `SESSION_SECRET` and `REVIEW_ADMIN_PASSWORD_HASH`. See the [README](README.md#publish-a-client-review) for generating a replacement review credential. Weezie provides credentials through a private channel. |

The local deployment configuration `wrangler.jsonc` and test secrets under `.local/` are ignored by Git. A fresh clone can run the local rehearsal. To deploy the existing review from a fresh clone, obtain Cloudflare access and recreate its local Wrangler configuration from the verified settings above. [`wrangler.example.jsonc`](wrangler.example.jsonc) is for the PostgreSQL staging setup. Its bindings differ from the review.

For an authorized review update, confirm `wrangler whoami` and the Worker name, build, then deploy. These commands use the existing local review configuration and secret file. GitHub and the deployed Worker are updated independently.

```sh
pnpm exec wrangler whoami
pnpm cf:build
pnpm exec wrangler deploy --config wrangler.jsonc --secrets-file .local/tentoes-review-secrets.json
```

After deploying, check `/`, `/shop`, `/admin/login`, and [the health endpoint](https://10toes-review.pages.dev/api/health). Health should show `mode: client-review` and `checkout: rehearsal` if test checkout is open. Check that unsigned visits to `/admin` redirect to staff sign-in, that the retired hostname returns 404, and that sample payment redirects stay on the branded address. Before a client delivery, check mobile scrolling, tap and keyboard rack controls, the currency selector, and successful and failed test payments.

## What needs to happen before sales go live

1. **Approve the review.** Get the client’s feedback on the logo opening, rack, editorial, catalogue and order flow. Work through corrections one at a time with a phone and desktop check.
2. **Collect launch inputs.** Confirm the primary domain, brand assets and image permissions, product photos, names, size and colour options, prices, stock counts, shipping areas and fees, support inbox, and returns and privacy copy. Confirm which countries Tentoes can deliver to.
3. **Set up staging.** Use a separate Worker and a Tentoes-owned PostgreSQL database. Apply the migrations with `pnpm db:migrate` and connect through Hyperdrive with query caching disabled for transactional reads. Bind private R2 product storage. Set the staging origin and unique staging secrets. Follow the [staging setup](README.md#prepare-cloudflare-staging).
4. **Verify Paystack and email.** Use a Paystack test key and register `/api/paystack/webhook` on the staging origin. Confirm test charge verification, stock changes, correct amounts, declined and duplicate callbacks, and fulfilment. Verify the sending domain, Cloudflare Email binding, support inbox, receipt delivery, and scheduled retries. The email binding is for outbound messages. Confirm who provides the staff mailbox.
5. **Prepare production.** Use the approved domain and separate production data, secrets, bucket, email sender, and Paystack live settings. Decide how Tentoes will own or access Cloudflare, the repository, the database and the merchant account. The temporary `pages.dev` link can remain a review URL during that handover.
6. **Approve opening sales.** Begin with checkout closed. Check the approved catalogue, rates, mobile experience, backups, support handoff and monitoring. Run the agreed launch checks in Tentoes staging first. Open checkout from staff **Delivery and sales** once Tentoes approves.

### Operations to retain

- Keep NGN/kobo totals and stock checks server-side. Review exchange rates as display data. For a sale, reconcile the signed Paystack event against order reference, amount, and currency before recording payment and reducing production stock.
- Keep review and production buckets, database access, and staff credentials separate. Any session-secret rotation affects signed links and existing staff sessions. Set and test it deliberately when moving environments.
- Retain deployment versions and database backups before risky changes. If a review release fails, roll back the Worker version in Cloudflare, then retest the Pages address and its checkout.
- The review is designed as a lightweight demonstration. A 100-concurrent-shopper target still needs a defined traffic mix and a load test on staging. Monitor asset weight, Worker errors and latency, database connections and payment reconciliation before broad launch.

## Continue the later phases

**Phase 2 · Creative Connect.** Start with the approved directory and the creator profile schema. Confirm who can create and edit profiles, the visibility of contact details, how portfolios are uploaded, and which filters launch. Build mobile directory search and profile viewing, then moderation and staff publishing workflows appropriate to the agreed roles. Get sign-off before adding member stories, collaborations, messaging, or creator matching.

**Phase 3 · Tentoes Studio.** Start with staff-only upload and public playback. Confirm video length, quality, rights, captions, and expected views. Use a video delivery service chosen for those numbers, then verify upload, processing, playback, and the editorial publishing flow. Keep the code in the same product unless the chosen media workflow requires a separate service.

**Phase 4 · Events and ticketing.** Start with event listings, tickets, and QR check-in. Confirm venue, inventory, ticket classes, purchase and refund rules, and the check-in permissions. Test payment-to-ticket delivery and prevent one pass from being redeemed twice. Add event workflows after organizer and attendee acceptance.

## Give this to the next AI or developer

Share this file and the repository. Include `Tentoes map.pdf`, the revised proposal, approved assets, and the latest client corrections if they need to make scope or design decisions. The earlier click-through is in `output/prototype/tentoes-shopping-flow.html` in the parent project folder. Use the Next.js repo for application changes. Share the credentials through an authorized private channel when the next developer needs deployment or staff access.

> Continue the existing Tentoes Network Worldwide build. Read `HANDOFF.md` and `README.md` in the `phase-one` repo. Check the Git branch and the current Cloudflare review. Start with the latest client feedback and preserve the hero, rack, and shopping flow while making scoped changes. Test locally, then verify the affected journey on the review after an approved deployment. Keep checkout in rehearsal until Tentoes approves production and the staging checks pass. Update this handoff when scope, environment, or launch status changes.

## Source documents

- `Tentoes map.pdf` in the parent project folder. Read pages 3–10 for feature detail and pages 10–11 for the original roadmap.
- `output/pdf/Tentoes-1800000-Phased-Proposal.pdf` in the parent project folder. Read page 1 for the four release deliverables and page 2 for operations, terms, and optional upgrades.
- [Tentoes Instagram](https://www.instagram.com/tentoesnetworkworldwide/) and the [Project Worldwide reel](https://www.instagram.com/reel/CmBrVXEoLjb/) for editorial references. Image links and alt text are kept with the content in [`lib/editorial.ts`](lib/editorial.ts).
