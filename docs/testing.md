# Testing

## On a computer
- `npm test`: the domain logic, and every migration on an in-memory Postgres (PGlite). `npm run typecheck`: the types. Both must pass before a commit.
- `npx playwright test`: the app in WebKit (Safari's engine) at iPhone size, with made-up data and no database. `tests/e2e/pictures.ts` makes the pictures; never use a real photo.
- If a new file isn't seen by a test that lists files (`import.meta.glob`), clear the cache: `npx vitest --clearCache`.

## On GitHub
`.github/workflows/browser.yml` runs on every push to a `claude/**` branch, or by hand from the Actions tab. It needs no secrets, never touches the database and is free for a public repository.
- **e2e**: every browser test, in six parts.
- **look**: a tour of every screen with 14 months of made-up data (`tests/look/sample.ts`), at phone and desktop size, in five parts. The sample includes rows as older versions wrote them. The tour also compares everything stored before and after: looking around must not change a single row or photo.

To see the pictures without downloading the artifact: save the log of a `look` job, then `node tests/look/print.mjs --read <log> <folder>`.

## Before a change goes live
1. `npm test`, `npm run typecheck` and `npm run build` pass, and the browser run on the branch is green.
2. Look at the pictures of the screens that changed.
3. Merge to `main`; Vercel builds and publishes it.

To go back: in Vercel, open Deployments, pick the last good one and choose Promote to Production; or `git revert` the merge and push.
