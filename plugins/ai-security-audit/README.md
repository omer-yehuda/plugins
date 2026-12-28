# AI Security Audit

**Find out if your app has real security problems, before someone else does.**

> Part of [five separate plugins](../../README.md). This one works on its own.

It reads the code of an app you own, looks for problems that could really hurt you or your users, and explains in plain words what to do. **It never changes your code.** It knows the mistakes AI coding tools often make, so it fits apps built with AI.

You get a report with a score, what to fix first, and what it could not check. It can be in English or Hebrew. If it finds no real problems, it says so.

```
/plugin install ai-security-audit --marketplace omer-yehuda/plugins
```

Then say or type:

```
/ai-security-audit:audit
is my app safe to launch?
בדוק אם האפליקציה שלי מאובטחת
```

See a [sample report](docs/sample-report-nodegoat.html) (Hebrew; download it and open it in a browser). It audits OWASP NodeGoat, a project that is vulnerable on purpose for teaching.

## How it works

| Step | What happens |
|---|---|
| Scope | Finds what exists: web, API, server, data platform, mobile, desktop, IoT, AI features. Asks at most three questions. |
| Triage | A read-only script lists leads with secrets masked. Leads are not findings. |
| Deep check | Goes domain by domain and names the line that enforces each control. If there is no such line, the control is missing. |
| What code cannot show | Dashboards, live databases and devices are marked "not verified", with where to click or what to run. |
| The real-risk test | A finding needs a place in your system, a realistic way to reach it, and real harm to confidentiality, integrity, availability or reliability. Anything else is dropped, or listed as optional hardening. "No real risks found" is a valid result. |
| Report | A score, a release decision, findings with evidence, a recommendation and a way to prove the fix. |

The score covers only what was verified, and the report shows how much that was. An open critical finding caps it at 39, an open high one at 69.

## What it will not do

- Change anything. Fixing is a separate task that you start yourself, with the report in hand.
- Fill a report with scanner noise to look thorough.
- Touch a running system you do not own or have not approved.
- Print a full secret, download other people's data, or write a working attack.

It is a snapshot by an AI reviewer, not a certificate. For payments, health data, minors, many users or physical equipment, get an independent penetration test too. The privacy notes are orientation, not legal advice.

## Requirements

Python 3 for the two scripts, with no packages to install. `git` is used only to scan history. Everything is free to run. Without Python the audit still works from the checklist.

## Where your files are, and how to remove them

The assessment (`assessment.json`, `leads.json`) and the `security-report/` folder are written where the audit runs them, outside the audited project's repository. They describe your weak points: keep them private and do not commit them. Nothing is uploaded.

To remove the plugin: `/plugin uninstall ai-security-audit@omer-plugins`.

## Troubleshooting

| You see | Do this |
|---|---|
| The score says "provisional" | Less than 70% was verified. The "Not verified" list says what to check. |
| "python3: command not found" | On Windows the command is usually `python`. |
| `check` lists problems | The assessment is missing evidence or a finding. Complete it; the report is not written until it is consistent. |
| Many leads that are not real | Expected. The audit confirms each one before it becomes a finding. |

## Development

`node --test plugins/ai-security-audit/tests/*.test.js` (needs Python 3).

## Licence

MIT ([LICENSE](LICENSE)). Standards named in the catalogue (OWASP, CWE, ETSI, NIST) belong to their owners; the mappings are for navigation, not a claim of conformity. Not affiliated with, sponsored or endorsed by Anthropic.
