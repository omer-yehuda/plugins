# Sources

Cite only what supports the sentence. "Checked" means material from that page or a search extract of it was seen on 28 Dec 2026 while building this skill. "Reference" means a standard entry point to open before quoting. Re-check anything time-sensitive.

## Evidence on AI-built software (checked)
- Veracode 2026 GenAI Code Security Report: https://www.veracode.com/blog/2026-genai-code-security-report-ai-risk
- Tenzai benchmark, reported by SecurityWeek: https://www.securityweek.com/vibe-coding-tested-ai-agents-nail-sqli-but-fail-miserably-on-security-controls/
- Invicti, 20,000 generated apps: https://www.invicti.com/blog/security-labs/security-issues-in-vibe-coded-web-apps-analyzed
- Escape methodology: https://escape.tech/blog/methodology-how-we-discovered-vulnerabilities-apps-built-with-vibe-coding/
- CVE-2025-48757 Lovable and RLS: https://nvd.nist.gov/vuln/detail/CVE-2025-48757
- Wiz, Moltbook exposure: https://www.wiz.io/blog/exposed-moltbook-database-reveals-millions-of-api-keys
- Package hallucination study: https://arxiv.org/abs/2406.10279

## Platform and incident guidance (checked)
- Supabase, securing data: https://supabase.com/docs/guides/database/secure-data
- Supabase, API keys: https://supabase.com/docs/guides/api/api-keys
- Supabase, hardening the Data API: https://supabase.com/docs/guides/api/hardening-data-api
- React2Shell, CVE-2025-55182: https://vercel.com/kb/bulletin/react2shell
- Trivy compromise, CVE-2026-33634: https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23
- Coding agent configuration flaws: https://blog.checkpoint.com/research/check-point-researchers-expose-critical-claude-code-flaws/
- Instruction-file poisoning: https://labs.cloudsecurityalliance.org/research/csa-research-note-agent-instruction-file-poisoning-20261027/

## Standards (checked)
- OWASP Top 10 2025: https://owasp.org/Top10/2025/
- OWASP Mobile Top 10 2024: https://owasp.org/www-project-mobile-top-10/
- OWASP Agentic Applications Top 10 2026: https://genai.owasp.org/top-10-for-agentic-applications-2026/
- OWASP Password Storage: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP ISVS mapping: https://owasp.org/IoT-Security-Verification-Standard-ISVS/en/Appendix_B-Compliance_Mapping.html
- EN 303 645 in practice: https://www.pentestpartners.com/security-blog/en-303-645-is-the-baseline-not-the-finish-line-for-iot-security/
- Israel Amendment 13: https://www.loc.gov/item/global-legal-monitor/2025-11-17/israel-amendment-to-privacy-protection-law-goes-into-effect/

## Reference
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- OWASP API Security Top 10 2023: https://owasp.org/API-Security/
- OWASP MASVS and MASTG: https://mas.owasp.org/
- OWASP Cheat Sheets: https://cheatsheetseries.owasp.org/
- OWASP LLM Top 10: https://genai.owasp.org/llm-top-10/
- NIST SP 800-63B-4: https://pages.nist.gov/800-63-4/sp800-63b.html
- NIST post-quantum: https://csrc.nist.gov/projects/post-quantum-cryptography
- RFC 8725 JWT and RFC 9700 OAuth: https://www.rfc-editor.org/
- ESP-IDF security: https://docs.espressif.com/projects/esp-idf/en/latest/esp32/security/index.html
- AWS IoT policies: https://docs.aws.amazon.com/iot/latest/developerguide/iot-policies.html
- CWE: https://cwe.mitre.org/ , OSV: https://osv.dev/ , CISA KEV: https://www.cisa.gov/known-exploited-vulnerabilities-catalog
- EU CRA: https://eur-lex.europa.eu/eli/reg/2024/2847/oj
- Israel Privacy Protection Authority: https://www.gov.il/he/departments/the_privacy_protection_authority

## Code shorthand in the catalog
`A01` to `A10`: OWASP Top 10 2025. `API1` to `API10`: API 2023. `M1` to `M10`: Mobile 2024. `LLM01` to `LLM10`: LLM 2025. `ASI01` to `ASI10`: Agentic 2026. `CWE-n`: weakness. `EN303645-5.n`: ETSI provision. Catalog mappings aid navigation and are not a formal conformity claim.
