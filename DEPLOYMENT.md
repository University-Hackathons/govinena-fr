# Frontend deployment (Feature 15)

The full guide, covering hosting, backend variables, health checks, CI and data-freshness
limits, is `govinena-bk/DEPLOYMENT.md`. This page lists what is specific to the frontend.

## Build and run

```bash
npm ci
npm run build
npm start            # PORT defaults to 3000
```

Vercel works without changes: framework preset Next.js and Node 24.

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `SUPABASE_URL` | yes | https in production |
| `SUPABASE_PUBLISHABLE_KEY` | yes | Publishable key only; `sb_secret_`/service-role keys are rejected |
| `API_BASE_URL` | yes | Backend origin; used only by server code (BFF routes, proxy) |
| `NEXT_PUBLIC_API_BASE_URL` | optional | Inlined into the browser bundle at build time; never put secrets here |
| `NEXT_PUBLIC_SITE_URL` | recommended | Public https origin, used for canonical URLs, Open Graph, `robots.txt` and `sitemap.xml` |
| `MAP_PROVIDER`, `MAPBOX_ACCESS_TOKEN` | optional | Public `pk.` token only |
| `SKIP_ENV_VALIDATION` | no | `true` turns the startup check into a warning |

`src/instrumentation.ts` runs `checkDeploymentEnv` when the server starts. In production, a
missing or unsafe required value stops the server, with only the variable names reported.

## Production behaviour

- **Sessions:** httpOnly, `SameSite=Lax` Supabase cookies (`Secure` in production). The proxy
  checks the session on every private page and BFF route. Signed-out visitors get a 307 to
  `/login`; new accounts are sent to `/onboarding`. Private responses are `private, no-store`.
- **SEO:** the landing page, `/login` and `/register` are indexable, with metadata, canonical
  URLs and Open Graph tags. Workspace pages, password-reset pages and `/api/` are `noindex` and
  disallowed in `robots.txt`.
- **Security headers:** `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` and
  `Permissions-Policy` are set; HSTS is added in production, and `X-Powered-By` is removed. No
  CSP yet: Next.js inline scripts would need nonces.
- **Errors:** BFF routes return fixed, safe messages. A backend 429 is passed through with
  `Retry-After` ("Please wait N seconds"). Every backend call carries an `X-Request-ID`
  (`fe-…`) that appears in the backend logs.

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run build
npx next start -p 3100 &
E2E_BASE_URL=http://localhost:3100 npx playwright test
```

`e2e/production.spec.ts` covers metadata, `robots.txt`/sitemap, headers, redirects on every
private page, keyboard sign-in and mobile overflow. It also contains the full new-farmer
workflow (onboarding → produce → recommendation → accept → monitoring → reload → sign out),
which runs when given `E2E_NEW_FARMER_EMAIL`/`E2E_NEW_FARMER_PASSWORD` (a confirmed account
with **no** farmer profile) and `E2E_COMPARISON_FRESH_PRICES=1` (for example after
`python -m app.demo.seed`).
