# Web, API and data platforms

## Contents
1 Route table. 2 Object and function access. 3 Sessions and OAuth. 4 Browser controls. 5 Input. 6 SSRF. 7 Money and workflow. 8 Supabase. 9 Firebase. 10 Stack notes. 11 Minimum authorisation test set

## 1. Route table (IDN-01, ACL-08)
List everything callable: framework routes, server actions, tRPC, GraphQL resolvers, RPC functions, edge functions, websockets, webhooks, cron endpoints, health/debug, old versions. Mark each: public by intent, any user, owner, admin, machine. Then name the enforcing line. Default deny is best: a new route is closed until opened.

Framework middleware is a convenience layer. Repeat authorisation at the data access layer. Middleware bypasses have happened (Next.js CVE-2025-29927).

## 2. Object and function access (ACL-01 to 05)
- Put owner or tenant in the query itself, `where id = ? and owner_id = ?`, using the identity from the verified session.
- Return 404 for objects the caller may not know exist.
- UUIDs reduce guessing and are not authorisation.
- Check nested ids: `/orgs/A/projects/B` must prove B belongs to A.
- Check bulk endpoints, CSV export, search, counts, file links, notifications and caches.
- Allow-list writable fields with a schema that rejects unknown keys. Shape responses explicitly.

## 3. Sessions and OAuth (IDN-02 to 08)
- JWT: fixed algorithm, signature, `iss`, `aud`, `exp`; asymmetric keys when several services verify; key rotation with `kid` limited to known keys.
- Cookies: `HttpOnly; Secure; SameSite=Lax` or `Strict`, `__Host-` prefix, no broad Domain.
- Stateless tokens still need revocation: short access life plus rotating refresh tokens, or a session version check.
- Reset: random 128-bit+ token stored hashed, single use, short life, base URL from configuration and not from the Host header.
- OAuth: authorization code with PKCE, `state`, `nonce`, exact redirect. Link accounts only on a provider-verified email.
- Changing email, password, MFA or payout details needs recent re-authentication and a notice to the old contact.

## 4. Browser controls (WEB-01 to 07)
- CSP begins in report-only, then enforce with nonce or hash. Useful minimum: `default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`, adapted to real needs. `frame-ancestors` supersedes X-Frame-Options; keep both for older browsers.
- HSTS: raise max-age gradually. `includeSubDomains` and `preload` can break HTTP-only subdomains and are hard to undo.
- CSRF: matters when the browser attaches credentials by itself. Use framework tokens or strict Origin / `Sec-Fetch-Site` checks with SameSite.
- CORS relaxes browser protection. It does not stop curl, bots or servers, so it never replaces authentication.
- XSS: rely on framework encoding, then find each escape hatch. Sanitise rich text with a maintained library such as DOMPurify at render time.

## 5. Input (INP-01 to 08)
Validate at the boundary with a schema; encode at the output. Uploads: size cap, detect type by content, new random name, separate origin or private bucket, re-encode images, treat SVG and HTML as active. Archives: cap entries and expanded size, reject absolute and parent paths. Webhooks: verify the HMAC over the raw body before parsing, reject stale timestamps, record the event id under a unique constraint.

## 6. SSRF (ACL-06)
Best is an allow-list of hosts. If arbitrary URLs are a real feature: only http/https, resolve DNS and reject private, loopback, link-local, CGNAT and metadata ranges for IPv4 and IPv6, connect to the checked address, re-validate each redirect, cap size and time, and fetch from an isolated network without cloud credentials. Enforce IMDSv2 on AWS.

## 7. Money and workflow (BIZ-01 to 03)
Client sends product ids and quantity. Server loads price, currency, tax, discount and rights. Reject quantity below 1 and absurd maximums. Fulfil only from a verified provider webhook after matching amount, currency and order. Use idempotency keys and a transaction or conditional update (`update ... set balance = balance - x where id = ? and balance >= x`). Check refund, cancel, trial restart, referral and plan downgrade.

## 8. Supabase (DAT-01 to 04)
- The publishable or anon key is public. The secret or service_role key bypasses RLS and must stay on a server.
- Run `scripts/supabase_readonly.sql` against production and open the dashboard Security Advisor.
- Each command needs thought: SELECT and DELETE use USING; INSERT uses WITH CHECK; UPDATE needs both so a row cannot be handed to another owner.
- Specify `to authenticated`, then still add ownership: `(select auth.uid()) = user_id`.
- `user_metadata` is user-editable. Put roles in a protected table or `app_metadata`; remember claims stay stale until token refresh.
- Views: `security_invoker = true`. SECURITY DEFINER functions: outside exposed schemas if possible, `set search_path = ''`, revoke execute from `public` and `anon`, check the caller inside.
- Storage has separate policies on `storage.objects`; a public bucket skips read policy. Realtime channels need their own authorisation. Edge Functions need JWT verification or a webhook signature.
- Grants and RLS are separate layers. Disable the Data API or expose a dedicated schema when clients do not need it.
- Key formats and defaults are changing during 2026 and 2027: check Supabase's current documentation.

Safe proof with the owner's permission: use the public key to request one row with only its id from each table, anonymously, then as user A for an id of user B. Stop at the first proof.

## 9. Firebase (DAT-01, DAT-02)
Web config is public by design. Security comes from Firestore, Realtime Database and Storage rules plus App Check as an abuse layer. Flag `if true`, `if request.auth != null` alone, expired test-mode dates, missing field validation, and parent rules that open subcollections. Compare repo rules with deployed rules. Test with the emulator. Admin SDK bypasses rules, so functions need their own checks. Custom claims are set only by a trusted server.

## 10. Stack notes
- **Next.js/React:** server actions are public endpoints; keep secrets in `server-only` modules; props to client components are public; check React Server Components advisories (React2Shell, CVE-2025-55182, affects React 19 RSC and Next 15.0.0 to 16.0.6, with later follow-up fixes, so take the newest patched release in the line and rebuild).
- **Express/Nest:** `trust proxy` set to the exact hop count; body limits; async errors handled; global guard with explicit public marker; ValidationPipe with whitelist and forbidNonWhitelisted.
- **ASP.NET Core:** fallback authorisation policy; search `[AllowAnonymous]`; resource-based authorisation; antiforgery for cookie apps; parameterised `FromSql`; never `FromSqlRaw` with concatenation; DTOs, not entities; Data Protection keys persisted and protected.
- **Python:** Django `DEBUG`, `ALLOWED_HOSTS`, `check --deploy`; FastAPI dependencies on each router; Flask secret key.
- **GraphQL:** resolver-level authorisation, depth and cost limits, alias and batch counting. Turning introspection off is not a control.

## 11. Minimum authorisation test set
Create users A and B in tenant 1, C in tenant 2, admin D. For every sensitive resource test anonymous, A own, A to B, A to C, A as admin; for read, list, create with foreign owner, update, reassign owner, delete, export and file. Expected results belong in an automated test so the hole does not return.
