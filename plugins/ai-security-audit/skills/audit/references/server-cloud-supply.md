# Server, cloud, supply chain and recovery

## 1. Exposure (INF-01, 02, 07)
Compare three views: what listens on the host (`ss -tulpn`), what the firewall or security group allows, and what is reachable from outside, checked by the owner on owned addresses. Include IPv6. Docker published ports can bypass host firewall tools such as ufw: bind internal services to `127.0.0.1` or a private network.

SSH: keys or short-lived certificates, `PasswordAuthentication no`, `PermitRootLogin no`, access through VPN or a session manager. fail2ban is noise reduction rather than the main defence. Database, cache, queue, metrics and admin panels remain private and still need authentication.

Origin behind a CDN: accept traffic only from the CDN (tunnel, mutual TLS, or allow-listed ranges plus a secret header), otherwise the WAF and rate limits can be skipped.

## 2. Host and container (INF-03, 04)
- Supported OS, automatic security updates, reboot policy, dedicated service users, systemd hardening.
- Containers: numeric non-root USER, read-only root, drop all capabilities then add, no privileged mode, no Docker socket, resource limits, digest-pinned minimal base, multi-stage build. Secrets passed as build arguments stay in layer history; use build secret mounts.
- Kubernetes: Pod Security restricted, network policies default deny, no cluster-admin for apps, service account token not mounted if unused, secrets encrypted in etcd, API not public.
- Reverse proxy: strip and set forwarding headers, request smuggling fixes, body and time limits, no path confusion between proxy and app.

## 3. AWS quick list (INF-05, 06)
Read-only evidence first (`aws ... get/list/describe`).
- Root has MFA and no keys. People use Identity Center. CI uses OIDC with the trust policy limited to repository and branch.
- No `Action:*` with `Resource:*`; watch `iam:PassRole`, `sts:AssumeRole`, `lambda:UpdateFunctionCode` and wildcard trust principals. Use Access Analyzer.
- S3 Block Public Access at account level; public snapshots and AMIs; bucket policies; presigned URL lifetime.
- Lambda URL `AuthType: NONE`, API Gateway routes without an authorizer, secrets in plain environment variables, over-broad execution roles.
- Cognito: self sign-up intent, writable custom attributes, unauthenticated identity pool roles, app client secret, token `aud` or `client_id` check.
- IMDSv2 required, hop limit considered. RDS private with TLS. KMS key policies. CloudTrail in all regions to a protected account. GuardDuty. Budget alarm.
- IoT Core: per-device policies using thing-name variables. See `iot.md`.

Apply the same questions to Azure, GCP, Cloudflare, Vercel, Netlify, Railway and Render: who is admin, is MFA forced, what is public, what do previews expose, where are secrets readable, what does the CI identity reach.

## 4. Dependencies (SUP-01, 02, 03, 06)
AI tools invent package names. One study of 16 models found many recommended packages did not exist, and the names often repeated, so attackers can register them.

For each new or unfamiliar dependency: does it exist in the registry, is it the intended project (follow from official docs), age, maintainers, repository, release history, install scripts. Do not "test" by installing.

Commit the lockfile, build with `npm ci` or equivalent, disable install scripts and allow the few required, delay adoption of brand-new releases by several days except for urgent security fixes, use a scoped registry for private names. Rank vulnerabilities by reachability, exploit evidence (CISA KEV, EPSS) and exposure. "0 vulnerabilities" says nothing about malicious packages or own code.

## 5. CI and release (SUP-04, 05)
- Pin third-party actions to full commit SHA and review updates. In March 2026 attackers moved nearly all trivy-action version tags to credential-stealing code (CVE-2026-33634). SHA pins help, but nested downloads and permissions still matter.
- `permissions:` read-only at the top, raise per job. No secrets for forks. Avoid `pull_request_target` that checks out contributor code. Pass untrusted text through environment variables, not `${{ }}` inside a shell.
- Separate build from deploy. Production requires approval. Trusted publishing with provenance where the registry supports it. Self-hosted runners must be isolated and disposable.
- Protect the accounts behind the code: git, registry, domain, email, app stores, cloud. One mailbox can often reset all others.

## 6. Logging and alerts (OPS-01, 02)
Log time, actor, action, object, result, source and request id. Never log secrets. Send copies off the host. Start with few useful alerts: login failure spike, new admin, MFA disabled, key created, bulk export, denied access burst, new country for admin, spend jump, device certificate used from two places. Prove one alert end to end.

## 7. Recovery (OPS-03, 04)
3-2-1 with one immutable or offline copy and separate credentials: a stolen production admin must not be able to delete backups. Restore into an empty environment and measure time. Include database, files, keys, configuration, DNS and firmware signing material.

Incident card on one page: contacts, how to stop writes, revoke sessions, rotate each key, take the app or fleet command channel offline, keep logs, who decides on notification, and where the plan is stored if systems are down.
