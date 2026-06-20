---
name: Session setup
description: How express-session + connect-pg-simple is wired; what breaks and why.
---

## Rule
Before the API server starts serving authenticated requests, two things must be true:
1. The `sessions` table must exist in Postgres.
2. `customFetch` in `lib/api-client-react/src/custom-fetch.ts` must pass `credentials: "include"` to every `fetch()` call.

## Why
- `connect-pg-simple` does NOT auto-create the table from a bundled SQL file when the server is built with esbuild (the file is not copied to dist). `createTableIfMissing: true` silently errors and sessions are never persisted — login returns 200 but the next request returns 401.
- Without `credentials: "include"`, the browser omits session cookies when the app runs inside a Replit iframe even though the origin is technically the same.

## How to apply
If sessions suddenly stop working (login 200 → next request 401):
1. Recreate the table: `CREATE TABLE IF NOT EXISTS sessions (sid varchar NOT NULL COLLATE "default", sess json NOT NULL, expire timestamp(6) NOT NULL, CONSTRAINT session_pkey PRIMARY KEY (sid) NOT DEFERRABLE INITIALLY IMMEDIATE) WITH (OIDS=FALSE); CREATE INDEX IF NOT EXISTS IDX_session_expire ON sessions (expire);`
2. Verify `credentials: "include"` is the first key in the fetch options spread in `custom-fetch.ts`.
