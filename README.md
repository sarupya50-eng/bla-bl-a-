# Purrlix Hosting Website

Responsive React + TypeScript storefront for Purrlix Minecraft reseller hosting, Premium and Budget VPS, paid bot hosting, and free bot hosting. The site includes the plan builder, monthly cart review, secure sign-in, and a persistent customer area for services, order tracking, invoices, profile, and support tickets.

## Run locally

Requires Node.js 20 or newer.

```sh
npm install
npm run dev
```

This starts Vite on `http://localhost:5173` and the SQLite API on port `3001`. The default database is created at `data/purrlix.sqlite` and persists between restarts.

For a local showcase account with sample Minecraft, bot, and VPS records, set `DEMO_LOGIN=1` before starting the dev server. Sign in with `demo@purrlix.gg` / `PurrlixDemo2026`. This seed is disabled in production and is only intended for local previews.

## Run in production

Build and serve the site plus API from the same Node.js process:

```sh
npm install
npm run build
npm start
```

Set `DATABASE_PATH` to a persistent writable disk path before starting the server. Keep that disk attached across deployments and back it up regularly. Put the Node app behind HTTPS; production login cookies are secure-only. If it runs behind a trusted reverse proxy, set `TRUST_PROXY=1`.

Do not deploy only the `dist/` folder to a static host: account registration and login need the Node API and writable SQLite database. The deployment platform must support a persistent Node process and persistent disk. For multiple server instances, replace the local SQLite session/database setup with a shared database and session store.

Passwords are hashed with scrypt; session tokens are random, stored hashed in SQLite, and sent in HttpOnly, SameSite cookies. Registration requires a valid email and a password of at least 10 characters. Profile details, avatars, orders, invoices, and support tickets are account-scoped. A saved order creates a payment-pending invoice and a provisioning service record; no payment is taken and paid status must come from a real payment integration. The external service panel is linked separately. Email verification, password recovery, and two-factor authentication are not connected. The two-factor control remains unavailable until a verification provider is configured.

All hosting plans remain monthly. Minecraft plans are described as reseller service on supplier infrastructure. Their USD monthly price is shown with the additional ₹50 fee. The free bot offer does not claim DDoS protection, NVMe storage, or 24/7 uptime. Location RTT is marked unmeasured.
