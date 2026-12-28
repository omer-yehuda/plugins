# Changelog

## 1.0.1 (2026-12-28)

Easier to understand.

- The description, the README opening and the command descriptions are rewritten in plain words, and say that this plugin works on its own. Commands and behaviour are unchanged.

## 1.0.0 (2026-12-28)

- `/ai-security-audit:audit`: a read-only audit of software you own. 123 controls over 16 domains, reference playbooks for web, API, data platforms, server and cloud, mobile, desktop, IoT, cryptography, AI agents and privacy rules, and a scored report (HTML and Markdown) in English or Hebrew.
- Read-only by design: it analyses and recommends, and never edits the project.
- Only real risks: a finding needs evidence, a realistic scenario and harm to confidentiality, integrity, availability or reliability, and `assess.py` refuses one without them. Good practice with no harm shown is listed apart and does not affect the score. A report with no findings is a valid result.
- Quality before length: the report has no size limit, each finding is written so a developer who was not there can understand and fix it, and `triage.py` says when a file has more matches than it lists.
- `triage.py` finds leads with the Python standard library: no network, no project code is run.
- `assess.py` keeps the assessment honest: no pass without evidence, no failure without a finding, no control removed.
- Before this first release: `triage.py` masks passwords inside any address (such as `mqtt://user:password@host`) and short values named password, token or key, and both scripts print Hebrew on a Windows console.
