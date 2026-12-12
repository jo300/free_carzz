# FreeCarzz (Angular + Node + SQLite)

Peer-to-peer car & bike rental with Kleinanzeigen-style listings and photo upload.

## Run it
    npm install
    npm start            # http://localhost:3000  (Angular is already built in dist/)
    npm run seed         # optional demo vehicles
    npm test             # API smoke test (double-booking, roles, pricing)

Log in as admin with ADMIN_EMAIL / ADMIN_PASSWORD (defaults: admin@freecarzz.local / ChangeMe123!, created on first start – change them via env vars).

## Develop the front end
    npm run dev:api      # terminal 1
    npm run dev          # terminal 2 -> http://localhost:4200 (proxies /api)
    npm run build        # rebuild dist/ after front-end changes (needs dev dependencies)

## Hosting on any provider
Any host that runs Node 20+ works (VPS, Render, Railway, Fly.io, cPanel "Setup Node.js App", Hostinger, etc.).
1. Upload the folder (without node_modules), run `npm install --omit=dev`, set start command `npm start`.
2. Set env vars from `.env.example` (at least JWT_SECRET and ADMIN_*).
3. The database is ONE file (`data/freecarzz.db`) and photos live in `uploads/`. Back up both = full backup.
   On hosts with ephemeral disks, mount a persistent volume and point DB_PATH / UPLOAD_DIR to it.
4. Put HTTPS in front (the host usually does this).

## Speed features
Lazy-loaded route chunks (each page 1–6 kB gzip) preloaded after first paint, WebP thumbnails (480px) generated on upload,
lazy images with width/height (no layout shift), first image `fetchpriority=high`, gzip, 30-day immutable image cache,
1-year cache for hashed JS/CSS, `content-visibility` on list rows, system fonts (no font download).

## Flow
Owner registers -> lists vehicle with photos -> admin approves -> customer picks dates (server-side price + deposit) ->
booking request -> owner confirms/declines. Overlapping dates are rejected inside a database transaction.

## Not included yet (honest list)
- Online payments (PayPal / PhonePe / UPI): no gateway is connected; money is arranged outside the app. Prices, deposit and commission are only recorded.
- Google/OTP login, email/SMS, owner KYC document upload, handover inspections, complaints, reviews, messaging, multi-admin permissions.
- Pending bookings do not expire automatically.
- Add rate limiting (e.g. express-rate-limit) before going public.
- Check Indian rental/insurance/permit rules with a professional before launch.
