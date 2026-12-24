# Tentoes Phase 1

A mobile storefront and staff workspace for Ten Toes Network Worldwide. The Project Worldwide rack uses ten garment views cut from the supplied reel. Journal and lookbook imagery comes from the brand’s public campaign posts. The starter AI Try-On lets a shopper preview a garment on a private, in-browser photo.

For the current review, production launch checklist, and later phases, see the [project handoff](HANDOFF.md).

## Project structure

- `app/` contains the storefront, staff dashboard, and API routes.
- `components/` contains shared UI, including the rack and checkout.
- `lib/` contains the catalogue, order, payment, and database logic.
- `public/media/` contains the brand, product, and campaign assets served by the site.
- `schema/` contains SQL migrations, and `scripts/` contains setup and local review commands.

## Review the whole store locally

Use Node.js 22 or newer and pnpm 11. Install from the lockfile and start the local rehearsal:

```sh
pnpm install --frozen-lockfile
pnpm review
```

- Storefront: http://127.0.0.1:3090
- Try-On Studio: http://127.0.0.1:3090/try-on
- Staff dashboard: http://127.0.0.1:3090/admin
- The rehearsal password is shown on the local sign-in page. This local-only server binds to loopback.
- Select a size, add the item to your bag, enter dummy delivery details and choose an area. At the payment screen, select a simulated outcome. A successful order appears in the staff dashboard and can move through fulfilment. No external provider receives the rehearsal data.
- Use **Delivery and sales** to close checkout and review the pre-sale storefront. Open it again to rehearse another order.
- The local PostgreSQL data persists in `.local/review`. Sample product prices, sizes, stock and delivery fees belong to the rehearsal database. Use `TENTOES_REVIEW_DATA` to point a rehearsal at a separate local database.
- Try-On Studio runs through a provider-agnostic size-aware generative job pipeline (`/api/try-on/jobs`) with dynamic SVG silhouette photo guides per garment type (Headwear headshot, Tops upper-body, Bottoms & Sets full-body, Footwear feet shot, Accessories carry shot), EXIF stripping, photo pre-flight checks, content-hash caching by `(photo + piece + size + height + build)`, before/after comparison, multi-piece outfit layering, saved looks with side-by-side size compare, look card export, and direct Add to Bag. By default it runs in zero-cost `rehearsal` mode; set `GEMINI_API_KEY` (recommended, `gemini-2.5-flash-image`), `OPENAI_API_KEY` (`gpt-image-1`), `FASHN_API_KEY`, or `FAL_KEY` to enable live clothing-only AI image generation, and add an R2 lifecycle rule expiring `tryon-tmp/` after 1 day.
- With the local server active, `pnpm test:review` exercises the store API and order flow using disposable synthetic orders. `pnpm build` verifies the production Next.js build. Use `pnpm review --production` to review that build.

## Publish a client review

Use a separate Cloudflare Worker with `TENTOES_ENV=client-review`, `workers_dev` and `preview_urls` set to `false`, and `APP_ORIGIN` set to the exact HTTPS Pages address. Point `WORKER_SELF_REFERENCE` to the review Worker. Bind a private, dedicated R2 bucket as `REVIEW_ORDERS` and configure a unique `SESSION_SECRET` of at least 32 characters. Use a `REVIEW_RATE_LIMIT` binding with 35 requests per minute and a bucket lifecycle rule to expire the `orders/` prefix after seven days.

The client review uses the same sample catalogue as the local rehearsal. Reviewers can pick a size, add it to the bag, check delivery fees, and simulate a successful or failed payment. The receipt stores the sample items and totals. Form contact details are discarded. The archive, lookbook, and journal are available if review checkout is closed.

Deploy the Pages gateway in `cloudflare/review-address/` in the same account as `tentoes-review`. The Pages service binding connects to the Worker with its public URLs disabled.

Enable `/admin/login` by configuring a `REVIEW_LOGIN_RATE_LIMIT` binding with 8 requests per minute and setting `REVIEW_ADMIN_PASSWORD_HASH` as a Worker secret. Generate the review password from 24 random bytes encoded as base64url and set the secret to its SHA-256 hex digest. Share the password privately with staff who need review access. The dashboard edits the sample catalogue and delivery settings, opens or closes test checkout, and lists recent test orders for fulfilment. Bind the review bucket as `PRODUCT_MEDIA` to enable sample product photo uploads.

## Prepare Cloudflare staging

1. Provision a Tentoes-owned PostgreSQL database and apply the SQL migrations with `DATABASE_URL` set to the migration connection and `pnpm db:migrate`. Do not run the local rehearsal seed on staging or production.
2. Connect the database through Hyperdrive with query caching disabled for transactional stock and payment reads. Provision a private R2 bucket for catalogue uploads. Copy `wrangler.example.jsonc` to `wrangler.jsonc`, fill the bindings and set the exact HTTPS origin.
3. Configure unique `SESSION_SECRET` and `MAINTENANCE_SECRET` secrets of at least 32 characters. Generate the staff password hash by passing a strong password on stdin to `pnpm --silent admin:password-hash` and set `ADMIN_PASSWORD_HASH` as a Worker secret. Store secrets through Cloudflare, outside the source tree.
4. Configure the Paystack **test** secret in staging. Set the webhook URL to `<APP_ORIGIN>/api/paystack/webhook`. Set up the Cloudflare Email sending domain and binding for `EMAIL_FROM`, and set `SUPPORT_TO` to the Tentoes inbox. The scheduled endpoint retries receipts and reconciles outstanding payments.
5. Build with `pnpm cf:build` and deploy to the intended Cloudflare account with `pnpm cf:deploy`. Open the site, sign in to staff, add a test product and delivery area, and complete a Paystack sandbox order. Verify the payment, stock change, receipt delivery and shipment update.

## Launch checklist

- [ ] Confirm the final catalogue, approved campaign images, retail prices, stock, variants, delivery fees and returns policy.
- [ ] Verify the custom domain, production database backups, R2 and the production sender. Switch `TENTOES_ENV` to `production` and use the live Paystack key for sales.
- [ ] Open with checkout closed. Review the public preview on a phone and desktop. Open sales in staff settings when authorised.
- [ ] Run the agreed payment verification and fulfilment checks and hand over the staff access.

Public sources used in the journal are linked beneath the photos. The reel appears as archive views because its flat garment shots do not establish distinct inventory or current availability. The rack uses an animated CSS turn. AI Try-On is delivered as a starter in-browser fitting preview; a hosted generative model remains a separately configured production upgrade.
