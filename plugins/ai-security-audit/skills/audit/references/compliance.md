# Privacy and product rules

Technical orientation, not legal advice. Laws, thresholds and dates change: verify with the regulator's current page, and send decisions to a lawyer.

## First questions
Where are users, where is the company, where is data stored, who are the processors, are there children, health, biometric, financial, location or employee data, and is a connected product sold?

## Israel
- Privacy Protection Law, 5741-1981, with Amendment 13 in force from 14 August 2025. It widened the regulator's enforcement powers and penalties and requires a privacy protection officer for certain bodies.
- Privacy Protection (Data Security) Regulations, 5777-2017, remain in force and scale by database security level. Check: database definition document, security procedure, access control and logs, risk survey and penetration testing at the high level, processor agreements, backup, and notice of serious incidents to the Privacy Protection Authority.
- Transfers abroad have separate regulations.
- Accessibility law matters for many Israeli sites but is not a security control. Mention it separately if relevant.

Storing passwords as a slow salted hash is normal practice. Plaintext or reversible storage is the problem.

## European Union
- GDPR when offering to or monitoring people in the EU: lawful basis, minimisation, rights, processor contracts, transfers, DPIA for high risk, breach notice to the authority generally within 72 hours of awareness unless risk is unlikely.
- Cyber Resilience Act (Regulation 2024/2847), products with digital elements placed on the EU market: manufacturer reporting of actively exploited vulnerabilities and severe incidents applies from 11 September 2026, with an early warning within 24 hours. Most remaining duties apply from 11 December 2027. Check whether the product and role are covered; pure SaaS and some sectors differ.
- Radio equipment: cybersecurity requirements under the RED delegated act, EN 18031 series.
- AI Act and NIS2 may apply by role and sector. Check, do not assume.

## Standards to map, not to claim
ASVS and MASVS for apps, ISVS and ETSI EN 303 645 for consumer IoT, IEC 62443 for industrial, ISO 27001 for the management system, PCI DSS for cards (prefer hosted payment fields so card data never reaches the app). An audit with this skill is not certification.

## Evidence worth storing
Data map, processor list, access reviews, risk decisions with owner and date, restore test, incident log, penetration test, SBOM, vulnerability handling record. For ISO-certified teams, link each finding to an existing risk and corrective action instead of making a parallel register.
