# EcoTrack — Smart Waste Segregation and Monitoring System

A full-stack web dashboard for monitoring IoT-connected smart waste bins across Tamil Nadu, India. Tracks bin fill levels, waste types, collection schedules, and sends alerts — with a real GPS map showing all bin locations.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/smart-waste run dev` — run the frontend (port 22073)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — session secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React, Vite, Tailwind CSS, Recharts, wouter, React Query, React Leaflet
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Auth: express-session (hardcoded credentials)
- Map: React Leaflet + OpenStreetMap

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth)
- `lib/db/src/schema/index.ts` — Drizzle DB schema (bins, classifications, schedules, notifications)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/simulator.ts` — IoT fill-level simulator (runs every 45s)
- `artifacts/smart-waste/src/pages/` — React pages (login, dashboard, bins, classifications, schedules, locations, notifications)
- `artifacts/smart-waste/src/components/app-layout.tsx` — Sidebar + layout

## Architecture decisions

- Contract-first: OpenAPI spec → Orval codegen → typed React Query hooks + Zod validation schemas
- Auth guard in router middleware (`artifacts/api-server/src/routes/index.ts`) blocks all routes except /healthz and /auth/*
- `read-all` notifications route registered BEFORE `/:id/read` to avoid Express route conflict
- IoT simulator uses `setInterval(45000)` started from `index.ts` on boot — picks 40-80% of active bins and increases fill by 3-9%
- Bins crossing 90% fill get status=full and a `bin_full` notification auto-created

## Product

- **Login** — session-based auth (username: RATHI, password: 12334)
- **Dashboard** — stat cards + Recharts bar chart + recent activity feed
- **Bins Management** — full CRUD table with type/status filters, fill level progress bars, simulate IoT fill
- **Waste Classifications** — card grid with recyclable/non-recyclable badges, search
- **Collection Schedules** — table with status transitions (pending → in-progress → completed)
- **Locations Map** — React Leaflet with custom color-coded SVG markers, live GPS dot, sidebar sorted by distance
- **Notifications** — alert feed with mark-read, mark-all-read, unread count badge in sidebar

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After any OpenAPI spec change → run codegen before touching routes or frontend
- `read-all` notifications route MUST be defined before `/:id/read` in Express router
- Never call service ports directly — always go through the shared proxy at localhost:80
- Leaflet CSS must be imported: `import 'leaflet/dist/leaflet.css'`
- The `sessions` table must exist in Postgres for `connect-pg-simple` to work. If sessions break, run: `CREATE TABLE IF NOT EXISTS sessions (sid varchar NOT NULL COLLATE "default", sess json NOT NULL, expire timestamp(6) NOT NULL, CONSTRAINT session_pkey PRIMARY KEY (sid) NOT DEFERRABLE INITIALLY IMMEDIATE) WITH (OIDS=FALSE); CREATE INDEX IF NOT EXISTS IDX_session_expire ON sessions (expire);`
- `credentials: "include"` is required in `customFetch` (lib/api-client-react/src/custom-fetch.ts) so session cookies are sent with every API request from the browser
- Bins have a `category` field: `biodegradable` (organic), `recyclable` (plastic/paper/metal/glass), `non-biodegradable` (mixed)

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
