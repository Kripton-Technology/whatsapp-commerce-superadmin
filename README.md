# WhatsApp Commerce — SuperAdmin Portal

Standalone administrative control center for the WhatsApp Commerce platform, styled with the Dokani dark theme.

## Architecture

- **Port:** `5174` (default in `vite.config.ts`)
- **Backend API:** Connects to the Express backend on port `8787` (via Vite proxy in development or `VITE_API_URL` in production)
- **Database Access:** Direct database reads, updates, hold/unhold toggles, trial extensions, and settings management via `/api/superadmin/*` routes.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start dev server on port 5174
npm run dev

# 3. Build for production
npm run build
```

