# Static-site hosting preparation

**Status: DEFERRED.** The public demo remains pending separate Product Owner authorization. No Render service, domain, secret, or deployment configuration was created for Sprint 006.

## Build shape

QR Studio is a static Vite application. If deployment is authorized separately, the intended build is `npm ci` followed by `npm run build`, with `dist/` as the static publish directory. The project can be served as static files; there is no API or backend requirement. The README must continue to say that no public demo is available until a deployment has actually been authorized and verified.

## Header review

The current security headers in `vite.config.ts` apply to Vite's local preview only. A hosting configuration would need an equivalent, host-specific policy reviewed against the app's worker, Blob, inline style, and local raster behavior:

- CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`.
- `X-Content-Type-Options: nosniff`.
- `Referrer-Policy: strict-origin-when-cross-origin`.
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- `X-Frame-Options: DENY`.

These are review inputs, not a production-ready Render configuration. CSP compatibility, static fallback behavior, caching, headers on the final host, and domain policy must be checked after explicit authorization. No deployment or hosting validation is claimed.
