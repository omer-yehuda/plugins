# Encryption, keys and brute force

## Contents
1 Words that get confused. 2 Passwords. 3 Encryption choices. 4 Key lifecycle. 5 Leaked key response. 6 Online guessing. 7 Offline guessing. 8 One-time codes. 9 Safe limiter test. 10 Post-quantum

## 1. Words that get confused
- **Hash** is one way (passwords, with a slow salted hash). **Encryption** is reversible with a key. **Encoding** (base64) protects nothing. **Signature** proves origin and integrity, not secrecy.
- "Passwords are encrypted" is a finding until shown to mean slow hashing.
- TLS protects transport. It does not stop a server, log or database from exposing the data.
- Disk encryption helps with stolen media, not with an app that hands out rows.

## 2. Passwords (CRY-01, IDN-07)
| Case | Setting |
|---|---|
| New system | Argon2id, at least 19 MiB, t=2, p=1; tune upward to the server's capacity |
| No Argon2 | scrypt N=2^17, r=8, p=1 |
| FIPS | PBKDF2-HMAC-SHA256, 600,000 iterations |
| Legacy bcrypt | Cost 10+, reject over 72 bytes, never concatenate user data before the password |

Upgrade at next login, storing the algorithm and parameters with the hash. A pepper is an optional extra, kept in KMS or a secrets manager. NIST SP 800-63B-4: minimum 15 characters when the password is the sole factor, 8 with MFA, allow 64+, check against breached lists, no composition rules, no periodic expiry. Prefer passkeys. High-entropy API tokens (128+ random bits) may be stored with SHA-256 or HMAC, since they are not guessable.

## 3. Encryption choices (CRY-02 to 07)
- Use a high-level library (libsodium, Tink, platform KMS) instead of assembling primitives.
- AES-256-GCM or ChaCha20-Poly1305 for data. GCM needs a unique 96-bit nonce per key: a single reuse can break confidentiality and integrity. With random nonces rotate the key well before 2^32 messages. On devices that lose state, use XChaCha20-Poly1305 random nonces, AES-GCM-SIV, or a counter persisted safely.
- Bind context (tenant id, record id, version) as associated data so ciphertext cannot be moved between records.
- Signatures: Ed25519 or ECDSA P-256. RSA 3072 for new keys, 2048 minimum. Key agreement: X25519.
- A password is not a key: derive with Argon2id. Derive several keys from one master with HKDF and different labels.
- Verify before parsing or acting. Compare MACs in constant time.
- End-to-end encryption claims need special care: who holds keys, how recipients are verified, recovery, metadata, and backups.

## 4. Key lifecycle (SEC-01 to 08, CRY-07)
Build this inventory, without values:

| Key | Purpose | Created where | Stored where | Who can use | Scope | Last rotated | Blast radius | How to revoke |
|---|---|---|---|---|---|---|---|---|

Rules: one purpose per key; separate environments; shortest life practical; workload identity (OIDC, IAM roles) instead of stored cloud keys; two valid versions during rotation; audit log of use; signing keys for releases and firmware in HSM or KMS with more than one approver; tested recovery for encryption keys, since losing one loses the data.

`.env` in `.gitignore` is the start, not the end. Check git history, CI logs, container layers, source maps, crash reports, browser bundles, mobile packages, chat history with AI tools and shared prompts.

## 5. Leaked key response
Order matters: 1) revoke or rotate at the provider, 2) deploy the replacement, 3) read usage logs from first exposure, 4) invalidate sessions or data the key could sign, 5) remove from code, 6) consider rewriting history only afterwards, since clones and caches remain, 7) add scanning so it does not recur. If a database password or signing key leaked, assume tokens could be forged and data read until logs show otherwise.

## 6. Online guessing (BRF-01, 03, 04, 06)
Distinguish the attacks since each needs a different answer:

| Attack | Shape | Main defence |
|---|---|---|
| Brute force | Many guesses, one account | Per-account growing delay, MFA |
| Password spraying | One common password, many accounts | Global failure monitoring, breached-password block |
| Credential stuffing | Real leaked pairs, many IPs | MFA or passkeys, breached check, device and risk signals |
| Token or id guessing | Many ids or codes | Entropy of 128 bits, attempt cap, ownership check |
| Resource flood | Many expensive calls | Quota per user and IP, edge limits, spend cap |

A sensible starting point for login, to be tuned by the product: allow about 5 failures freely per account in 15 minutes, then exponential delay or challenge; broader per-IP and per-network budgets; global alert on unusual failure rate. Avoid permanent lockout, because an attacker can use it to block real users. Send an email about new-device login. Apply the same limits to reset, sign-up, MFA, API key auth, admin, GraphQL and mobile endpoints.

Limiter defects to look for: in-memory counter with many instances or serverless; key built from raw `X-Forwarded-For`; whole IPv6 addresses rather than /64; counter reset by a success on another account; increment after the expensive hash rather than before; case or Unicode variants of the email counted separately; race between check and increment; store failure that opens the gate silently.

## 7. Offline guessing
After a database leak no rate limit applies. Then only the hash settings, password strength and pepper matter. The same is true for a captured WPA2 handshake, encrypted backup, device flash dump or JWT signed with a weak HS256 secret. HS256 secrets need 256 random bits.

## 8. One-time codes (BRF-02)
Six digits are a million options. Five attempts per code and a few codes per hour keep the chance tiny; unlimited attempts make it certain. Tie the code to the session, user and purpose; store it hashed; expire within about 10 minutes; consume atomically so parallel guesses do not each get a try. SMS is the weakest option and also costs money, so cap sends by number, account, IP and country.

## 9. Safe limiter test
Needs explicit approval, a staging target or the user's own test account, and a fixed count. Send for example 12 wrong logins, one at a time. Record status and delay. Stop at the first block. Then test whether changing a spoofed client-IP header resets the count, with one or two requests. Do not use real password lists or other people's accounts. Confirm the alert arrived.

## 10. Post-quantum (CRY-09)
Stay proportionate. A normal web app has far larger risks today. Prioritise if data must stay secret for a decade or more, or a device in the field for many years verifies firmware with a fixed key.
- Inventory algorithms and make them replaceable by configuration.
- Prefer platforms with hybrid key exchange X25519MLKEM768 in TLS 1.3; check vendor support.
- Standards: ML-KEM (FIPS 203), ML-DSA (FIPS 204), SLH-DSA (FIPS 205); LMS and XMSS for firmware (SP 800-208) with strict state handling.
- AES-256 and SHA-256 or stronger remain suitable. Never invent a hybrid scheme.
