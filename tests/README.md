# Test suite

Four suites, one folder. Nothing here is imported by the app.

| Suite | File | Runner |
| --- | --- | --- |
| Functional + E2E | `tests/e2e.spec.js` | Playwright |
| Accessibility + responsive | `tests/a11y.spec.js` | Playwright + axe-core |
| Load + stress | `tests/load.mjs` | autocannon |
| Security + privacy | `tests/security.mjs` | fetch (runs its own throwaway server) |

## Requirements

```bash
bun add -d @playwright/test @axe-core/playwright autocannon
bun x playwright install chromium
```

The site must be reachable (default `http://127.0.0.1:3000`, override with `BASE_URL`).
`load.mjs` reads hashed asset names from `dist/`, so build first.

Admin flows read `ADMIN_EMAIL` / `ADMIN_PASSWORD` from the environment or `.env`
and are skipped when those are missing. Values are never printed.

## Run

```bash
bun run test           # both Playwright projects (desktop 1440x900, mobile 375x812)
bun run test:security
bun run test:load
bun run test:all
```

Results: `tests/results/playwright.json`, `tests/results/load.json`.

## Notes

- Playwright blocks service workers so runs are deterministic; the install test
  exercises worker registration explicitly.
- The contact test posts one real message through the live form.
- Destructive probes (rate limits, XSS writes, login lockout) run against a
  throwaway copy of the app on port 3111 with a temporary database.
