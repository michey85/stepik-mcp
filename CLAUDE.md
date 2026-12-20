# Stepik MCP

https://stepik.org/api/docs/ - source of truth for the API endpoints.

To check a particular endpoint for a RAW format, use the following URL format:
https://stepik.org/api/docs/api-docs/api/course-reviews

https://github.com/StepicOrg/Stepik-API - examples

## Commands

- `npm run build` - compile TypeScript to `build/` (also produces the `stepik` bin)
- `npm run typecheck` - `tsc --noEmit`, use this to verify changes (no test suite exists)
- `npm run format` / `npm run format:check` - prettier

## Structure

- `src/services/` - Stepik API calls (auth, comments, reviews, lessons, promoCodes, etc.)
- `src/tools/` - MCP tool definitions exposed to the client, grouped by domain (`*-tools.ts`)
- `src/helpers/` - shared logic (e.g. HTML/CSS task building)
- Config comes from `.env.local` (see `.env.example`): `STEPIK_CLIENT_ID`, `STEPIK_CLIENT_SECRET`, `STEPIK_COURSES` (JSON array of `{id, title, isPackage?}`)
- Logs write to `logs/app.log` (`src/logger.ts`)

## Conventions

- `getAccessToken()` caches the token in memory for 10 minutes; after that it does a real OAuth request. Still, in any function that makes several Stepik requests (pagination loops, batch fetches), call it once up front and pass the token down to the per-request helpers; never call it inside the loop.
- Stepik's PUT replaces the whole object: writable fields missing from the request are reset to defaults. Update courses only through `updateCourse()` (`src/services/courses.ts`), and sections, units and lessons through `putFullObject()` (`src/services/fullUpdate.ts`), steps through `updateStepSource()` (`src/services/stepSources/client.ts`).
