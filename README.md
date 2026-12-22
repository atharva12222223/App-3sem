# Sadak Vyapar — Street Vendor Digital Registry & Customer Discovery Portal

A mobile-first, accessible full-stack app for digitizing street vending in India, aligned with the **Street Vendors Act, 2014** and **PM SVANidhi**. Three interfaces in one Next.js app:

| Portal | Route | Purpose |
|---|---|---|
| 🛒 **Vendor** | `/vendor` | OTP onboarding, Digital ID + QR, KYC uploads, giant Duty Status toggle (live location) |
| 📍 **Customer** | `/customer` | Map-based discovery, search/filter, verified badges, UPI deep-link payments, 1–5★ reviews |
| 🏛️ **Municipal Admin** | `/admin` | KYC approval queue, draw vending/no-vending zones on a map, broadcast push/SMS |

## Tech Stack

- **Next.js 14** (App Router) + TypeScript — frontend UI *and* backend API routes
- **Tailwind CSS** — high-contrast outdoor palette, large touch targets
- **Prisma** + **PostgreSQL** (current schema provider) — all models in `prisma/schema.prisma`
- **Leaflet / react-leaflet** — maps with OpenStreetMap tiles (no API key)
- **qrcode** — vendor Digital ID QR generation
- **UPI deep links** (`upi://`, `gpay://`, `phonepe://`, `paytmmp://`) per NPCI spec
- **Vitest** — unit tests for pure helpers in `tests/`

## Quickstart

You need a PostgreSQL database (local, Docker, or a hosted one such as Neon/Supabase) before starting.

```bash
cp .env.example .env   # then fill in the values below
npm install
npx prisma db push     # create the schema in your PostgreSQL database
npm run db:seed        # demo vendors, zones, admin, customer
npm run dev            # http://localhost:3000
```

### Environment variables (`.env`)

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Prisma |
| `AUTH_SECRET` | Yes in production | Long random string (32+ chars) used to sign session tokens and hash OTPs. Generate with `openssl rand -hex 32` |
| `FAST2SMS_API_KEY` | Yes in production | Fast2SMS key for sending OTP SMS. Without it, OTP login only works in development demo mode |

For zero-config local development you can switch the provider in `prisma/schema.prisma` to `sqlite` and set `DATABASE_URL="file:./dev.db"`, but the committed schema targets PostgreSQL.

**Demo OTP:** in development mode (no `FAST2SMS_API_KEY`), the OTP is generated per login and shown on screen / logged to the server console — it is **not** a fixed code. In production the code is only sent by SMS and is never returned by the API.
Seeded logins: vendor `9800000015` (SGBIT Gate Dosa & Idli), admin `9900011122`, customer `9600012345` (prefix +91).

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | `prisma generate && next build` (does **not** modify the database) |
| `npm start` | Start the production server |
| `npm test` | Run unit tests (Vitest) |
| `npm run db:push` | Push the Prisma schema to the database (dev) |
| `npm run db:migrate` | Create/apply a migration in development |
| `npm run db:deploy` | Apply migrations in production |
| `npm run db:seed` | Seed demo data |

> Database changes are deliberately **not** part of `npm run build`. Run `db:push` (dev) or `db:deploy` (production) explicitly when the schema changes.

## Folder Structure

```
prisma/
  schema.prisma            # Vendor, Customer, Admin, Document, Review,
                           # Favorite, VendingZone, Broadcast, OtpSession
  seed.js                  # demo data
src/
  app/
    page.tsx               # landing: choose your portal
    vendor/                # login → dashboard (QR, duty toggle, KYC uploads)
    customer/              # map/list home, vendor detail (UPI pay, reviews), login
    admin/                 # approvals table, zone editor, broadcast panel
    api/
      auth/otp, auth/verify            # phone+OTP → bearer token
      vendors                          # GET discovery (lat/lng/radius/category/q)
                                       # POST registration
      vendors/me, me/status, me/documents
      vendors/[phone], [phone]/reviews # public card + ratings
      customers/me/favorites           # save/unsave vendors
      upload                           # KYC file upload (multipart)
      admin/vendors, vendors/[phone]   # KYC queue + approve/reject
      admin/zones, zones/[id]          # polygon demarcation CRUD
      admin/broadcast                  # audience-targeted push/SMS
  components/
    OtpLogin.tsx, LanguageToggle.tsx, LanguageProvider.tsx
    vendor/    VendorRegistration, DutyStatusToggle, DigitalIdCard, DocumentUpload
    customer/  MapView, SearchFilterBar, VendorCard, VerifiedBadge,
               StarRating, UPIPayButton, ReviewSection
    admin/     AdminNav, PendingVendorsTable, ZoneEditor, BroadcastPanel
  lib/
    prisma.ts, auth.ts (OTP + HMAC bearer tokens), api-client.ts,
    upi.ts, geo.ts (haversine, point-in-polygon), categories.ts
public/
  manifest.webmanifest     # PWA install for vendors
tests/                     # Vitest unit tests for src/lib helpers
```

## Key Behaviors

- **Duty Status ON** → vendor appears in customer discovery; GPS re-pings every 2 min; going ON inside a red **No-Vending Zone** is rejected (403) by point-in-polygon check. Vendors who stop pinging are treated as closed.
- **QR Digital ID** (`SVY-XXXXXXXX`) encodes the public profile URL — scan → card → pay.
- **Approve** requires at least one Aadhaar document; decision updates all KYC docs and (stub) notifies the vendor.
- **Broadcasts** resolve audience (`ALL_VENDORS` / `ZONE:<id>` / `CATEGORY:<cat>`) to recipients; delivery is a console stub.
- **Language toggle** currently offers English/Hindi, the languages actually present in UI strings. Full i18n (next-intl or react-i18next) is still a TODO before offering more languages.

## Production Hardening TODOs

1. Configure a real SMS gateway (Fast2SMS is wired; MSG91/Gupshup/Twilio are alternatives) and set `FAST2SMS_API_KEY` + a strong `AUTH_SECRET`.
2. Move session token from `localStorage` to httpOnly cookies (iron-session / NextAuth).
3. Move KYC uploads to S3/MinIO + virus scanning + Aadhaar number masking.
4. Add shared rate limiting (Redis) for OTP endpoints when running more than one instance.
5. Wire FCM push notifications alongside SMS in the broadcast fan-out.
6. Add real i18n dictionaries and text-to-speech for low-literacy users.
