# ⚡ FixNow — Hyperlocal Electrician & Mechanic Marketplace

Full-stack app: customers find verified electricians/mechanics nearby, chat, book, track live, pay and review. Professionals manage requests; admins verify professionals and resolve disputes.

| Layer | Tech |
|---|---|
| Frontend | React 18 + Vite + TypeScript + Tailwind, installable PWA |
| Backend | Express + TypeScript + Prisma |
| Database | PostgreSQL (Neon) |
| Real-time | Socket.IO (chat, booking status, availability, live GPS) |
| Maps | Leaflet + OpenStreetMap (no API key) |
| Nearby search | Bounding box in SQL + Haversine distance |
| Auth | JWT access (15m) + rotating refresh tokens (7d), bcrypt, phone OTP |
| OTP | Console (dev) · Fast2SMS · Twilio |
| Uploads | Cloudinary (ID documents) |
| Payments | Razorpay test mode (UPI) — built-in demo mode if no keys |
| Deploy | Vercel (client) · Render (server) · Neon (DB) |

## Run locally

Requires Node 18+.

### 1. Database (Neon)
Create a free project at https://neon.tech and copy the **direct** connection string.

### 2. Backend
```bash
cd server
npm install
cp .env.example .env        # paste DATABASE_URL, set the two JWT secrets
npx prisma db push          # creates the tables
npm run seed                # demo data
npm run dev                 # http://localhost:4000
```
Windows PowerShell: use `copy .env.example .env`.

### 3. Frontend
```bash
cd client
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:4000
npm run dev                 # http://localhost:5173
```

### Demo accounts (after `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Admin | admin@fixnow.dev | Admin@123 |
| Customer | customer@fixnow.dev | Password@123 |
| Provider | ramesh@fixnow.dev | Password@123 |

Other providers: arjun@, feroz@, suresh@, manoj@, vikas@ (all `@fixnow.dev`, same password). deepak@ and lokesh@ are pending verification so you can test the admin queue.

**OTP in dev:** new sign-ups see the 6-digit code on screen (and in the server console). Seeded accounts are already verified.

## Try these flows
1. **Booking:** log in as customer → Find Help → Book → log in as `ramesh@` in another browser/incognito → Accept → *I'm on the way* → customer clicks **Track live** → provider *Mark completed* → customer **Pay** and **Rate**.
2. **SOS:** customer taps 🚨 SOS → nearest online provider is alerted; if they ignore it for 45 s (or reject), the next nearest is alerted.
3. **Chat:** open any profile → Chat (messages arrive instantly in the other browser).
4. **Verification:** register as a professional → admin approves from the Verification queue → provider appears in search.

## Project structure
```
fixnow/
├── server/
│   ├── prisma/ (schema.prisma, seed.ts)
│   └── src/
│       ├── index.ts, config.ts, db.ts, socket.ts
│       ├── middleware/ (auth, error)
│       ├── routes/ (auth, providers, bookings, chat, reviews, payments, admin)
│       ├── services/ (dispatch = SOS cascade, serialize)
│       └── utils/ (jwt, otp, haversine)
└── client/
    ├── public/ (icons)
    └── src/
        ├── pages/ (Home, Find, ProviderPage, Login, Register, CustomerDashboard, ProDashboard, AdminDashboard, Chat, Track)
        ├── components/ (Navbar, MapView, ProviderCard, BookingModal, ReviewModal, SosModal, OtpForm, ui)
        ├── context/AuthContext.tsx
        └── lib/ (api with token refresh, socket, geo, pay)
```

## API overview (`/api`)
- **auth**: `POST register · verify-otp · resend-otp · login · refresh · logout`, `GET me`
- **providers**: `GET /` (lat, lng, radius, trade, q, available, sort) · `GET /:id` · `POST /:id/call-request` · `GET|PATCH /me` · `POST /me/id-document` · `GET /me/calls`
- **bookings**: `POST /` · `POST /sos` · `GET /mine` · `GET /:id` · `PATCH /:id/status` · `POST /:id/dispute`
- **chat**: `GET /conversations` · `GET /:userId/messages` (sending is over Socket.IO `chat:send`)
- **reviews**: `POST /`
- **payments**: `POST /order` · `POST /verify`
- **admin**: `GET stats · providers · disputes · bookings`, `PATCH providers/:id/verification`, `PATCH disputes/:id/resolve`

Socket events: `chat:send` / `chat:message`, `booking:new`, `booking:update`, `booking:released`, `booking:join`, `location:update`, `provider:availability`, `call:requested`.

## Production setup

### Neon
Use the same (or a separate) database. Run `npx prisma db push` against it once, then `npm run seed` if you want demo data.

### Server on Render (Web Service)
- Root directory: `server`
- Build command: `npm install --include=dev && npm run build`
- Start command: `npm start`
- Environment variables: everything in `server/.env.example`, with
  - `NODE_ENV=production`
  - `CLIENT_URL=https://your-app.vercel.app` (comma-separate multiple origins)
  - strong random `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`
- The free tier sleeps when idle; the first request after a pause is slow.

### Client on Vercel
- Root directory: `client`, framework preset: Vite
- Env var: `VITE_API_URL=https://your-api.onrender.com`
- `vercel.json` already rewrites all routes to `index.html`.

### OTP (real SMS)
- `OTP_PROVIDER=fast2sms` + `FAST2SMS_API_KEY` (India DLT rules apply), or
- `OTP_PROVIDER=twilio` + `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`.
- For a demo deployment without SMS, keep `OTP_PROVIDER=console` and set `SHOW_DEV_OTP=true` so the code is shown on screen. **Never do this for real users.**

### Cloudinary
Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` to enable ID uploads. Without them the upload button returns a clear "not configured" message.

### Razorpay
Create test keys at https://dashboard.razorpay.com → set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. UPI works in test mode. With no keys, the app uses a demo payment confirm dialog; **don't leave keys empty in a real deployment.**

## Notes & next steps
- Nearby search uses a bounding box + Haversine in Node, which is fine for thousands of providers. For much larger scale, move to PostGIS (`earth_distance` or `ST_DWithin`) with a GiST index.
- The SOS timers are in-memory, so run a single server instance (or move the cascade to a job queue like BullMQ before scaling out).
- Tokens are stored in `localStorage` for simple cross-domain hosting (Vercel + Render). For stricter security, switch refresh tokens to httpOnly cookies on a shared parent domain.
- `npm run typecheck` (client) and `npm run build` (server) run the TypeScript compiler.
- Use `prisma migrate dev` instead of `db push` once the schema stabilises.
