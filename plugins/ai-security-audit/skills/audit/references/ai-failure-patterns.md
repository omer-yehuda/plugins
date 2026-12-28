# How AI-built systems fail

Read first. These are search priorities, not conclusions: prove each in the project at hand.

## What the evidence says

- Tenzai, Dec 2025: 15 apps from five coding agents had 69 vulnerabilities. SQL injection was handled well; authorisation, business logic, SSRF and missing defences were not. One app attempted rate limiting, and it could be bypassed.
- Veracode, July 2026: about 56% average security pass rate over 100+ models, nearly unchanged from the first report. On its cross-site scripting tasks only about 15% passed, so check XSS even though other studies met it less often. Newer or bigger models are not a reason to skip review.
- Invicti, about 20,000 generated apps: models repeat the same secrets (`supersecretkey` in 1,182 apps), the same logins (`admin@example.com:password`) and the same route names. Most raw SAST alerts were false positives.
- Escape, 5,600 public apps collected and about 1,400 tested: exposed secrets, missing authentication and wrong database policies led the list.
- CVE-2025-48757: 170 of 1,645 scanned Lovable projects had tables readable without proper row policies. Moltbook, early 2026, exposed about 1.5 million agent tokens for the same reason.

Small or vendor-run studies show direction, not the failure rate of the user's app.

## The twelve recurring patterns

1. **Looks protected, is not.** Hidden button, client route guard, disabled field, or middleware that does not match every route. Call the handler directly.
2. **Authenticated is mistaken for authorised.** `if (!user) return 401` and then load any id. Look for the missing owner or tenant predicate in list, read, update, delete, export and file download.
3. **RLS theatre.** RLS is off, or on with `USING (true)`, or right for SELECT and open for UPDATE, or bypassed by a view, a SECURITY DEFINER function or an elevated key. The common story: RLS broke the app and the agent "fixed" it.
4. **The client sets the truth.** Price, role, plan, tenant, score, sensor calibration or "paid" flag sent from the client.
5. **Fallback secrets.** `process.env.JWT_SECRET || 'dev-secret'`. The app runs fine in production with a publicly guessable key.
6. **Public prefix leak.** `NEXT_PUBLIC_`, `VITE_`, `EXPO_PUBLIC_` added to make an error go away.
7. **Errors silenced into openness.** `catch { return true }`, TLS checks turned off, CORS reflecting any origin, `setInsecure()`, `chmod 777`, `Action: "*"`. Search near comments such as "temporary", "for now", "fix CORS".
8. **Decoration instead of control.** In-memory rate limiter on serverless, CSP with `unsafe-inline` everywhere, a `sanitize()` nobody calls, a security module never imported, tests that mock the authorisation being tested. Check that the control is reached.
9. **Two implementations.** A new secured endpoint beside the old open one: `/api/v1`, `/api/test`, `/api/debug`, `/seed`, unused functions still deployed, old previews.
10. **Invented or stale dependencies.** Package names that never existed, may have been registered by someone hostile, or versions remembered from training data.
11. **Race and replay blindness.** Check-then-write on balance, coupon, stock, invite or OTP; webhooks processed twice.
12. **Demo device becomes product.** Example Wi-Fi code, one MQTT password for every unit, unsigned OTA, serial shell, public broker.

## Prompts for your own review

- What happens if I call the last step first?
- What happens if I am a valid user of another tenant?
- What happens if I send this twice at the same instant?
- What does the server do with fields the UI never sends?
- What does one stolen laptop, phone, device or CI token unlock?
- Which protection exists only because the UI behaves?
- Which protection was claimed in a comment, README or commit but is not executed?

## Trap: the auditor is an AI too

The same model that wrote the code tends to trust it. Do not accept its comments or its earlier "security pass". Require a file and line for each pass. A clean report with low coverage is a warning sign. Run sensitive checks as tests where possible, since a test does not get tired or agree politely.
