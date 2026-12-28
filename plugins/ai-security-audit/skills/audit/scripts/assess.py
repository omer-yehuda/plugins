#!/usr/bin/env python3
"""Assessment sheet, scoring and report. Standard library only.

  python3 assess.py init --surfaces web,api,server --name "My app" --lang he --out assessment.json
  python3 assess.py check assessment.json          # what is missing or inconsistent
  python3 assess.py report assessment.json --out-dir report   # report.md + report.html
"""
import argparse, html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
CATALOG = os.path.join(HERE, "..", "references", "controls.psv")
SURFACES = ["web", "api", "server", "baas", "mobile", "desktop", "iot", "ai"]
STATUS = ["pass", "partial", "fail", "not_verified", "na"]
SEV = ["critical", "high", "medium", "low"]
HARMS = {"confidentiality": "סודיות", "integrity": "שלמות", "availability": "זמינות", "reliability": "אמינות"}
CREDIT = {"pass": 1.0, "partial": 0.5, "fail": 0.0}
DOMAINS = {
 "SEC": ("Secrets and keys", "סודות ומפתחות"), "CRY": ("Cryptography", "הצפנה"),
 "IDN": ("Identity and sessions", "זהות והתחברות"), "BRF": ("Brute force and abuse", "Brute force וניצול לרעה"),
 "ACL": ("Access control", "הרשאות גישה"), "INP": ("Input and injection", "קלט והזרקות"),
 "BIZ": ("Business logic", "לוגיקה עסקית"), "WEB": ("Browser and HTTP", "דפדפן ו-HTTP"),
 "DAT": ("Data and database", "נתונים ומסד נתונים"), "INF": ("Server and cloud", "שרת וענן"),
 "SUP": ("Supply chain and CI", "שרשרת אספקה ו-CI"), "MOB": ("Mobile", "אפליקציית מובייל"),
 "DSK": ("Desktop software", "תוכנת דסקטופ"), "IOT": ("Device and IoT", "מכשיר ו-IoT"),
 "LLM": ("AI features and coding agents", "יכולות AI וסוכני קוד"), "OPS": ("Monitoring and recovery", "ניטור והתאוששות")}
T = {
 "en": dict(report="Security audit report", score="Score", grade="Grade", coverage="Verified coverage", verdict="Release decision",
  scope="Scope", summary="Summary", domains="Scores by domain", domain="Domain", findings="Findings", unverified="Not verified: needs you",
  passed="Verified controls", plan="Action plan", now="Now, before anything else", week="This week", month="This month",
  sources="Sources", method="How the score is built", evidence="Evidence", impact="Impact", scenario="How it could be abused", fix="Fix",
  verify="How to prove the fix", effort="Effort", confidence="Confidence", none="None", limits="Limits of this audit", chains="Attack chains",
  control="Control", how="How to check", sev=dict(critical="Critical", high="High", medium="Medium", low="Low"),
  conf=dict(confirmed="Confirmed", likely="Likely"), harms="Harms", hardening="Optional hardening (not risks)", clean="No real risks were found in what was verified.",
  block="Do not release", cond="Release only with a written exception", unk="Cannot decide yet: coverage is too low", ok="No release blocker found in the verified scope",
  prov="provisional", na="not assessed", accepted="Accepted risks",
  mtext="Each applicable control has a weight of 1 to 5. Pass earns full weight, partial half, fail none. Controls that were not verified earn nothing and are left out of the score; they lower coverage instead. An open critical finding caps the score at 39 and an open high finding at 69. Below 70% coverage the score is provisional and the grade cannot exceed C. A score is a way to rank work, not proof that a system is secure."),
 "he": dict(report="דוח ביקורת אבטחה", score="ציון", grade="דירוג", coverage="כיסוי מאומת", verdict="החלטת שחרור",
  scope="היקף הבדיקה", summary="תקציר", domains="ציונים לפי תחום", domain="תחום", findings="ממצאים", unverified="לא אומת: דורש פעולה שלכם",
  passed="בקרות שאומתו", plan="תוכנית פעולה", now="עכשיו, לפני הכול", week="השבוע", month="החודש",
  sources="מקורות", method="איך הציון מחושב", evidence="ראיה", impact="השפעה", scenario="איך אפשר לנצל את זה", fix="תיקון",
  verify="איך מוכיחים שתוקן", effort="מאמץ", confidence="ודאות", none="אין", limits="מגבלות הבדיקה", chains="שרשראות תקיפה",
  control="בקרה", how="איך בודקים", sev=dict(critical="קריטי", high="גבוה", medium="בינוני", low="נמוך"),
  conf=dict(confirmed="מאומת", likely="סביר"), harms="פוגע ב", hardening="הקשחה לא חובה (לא סיכונים)", clean="לא נמצאו סיכונים אמיתיים במה שאומת.",
  block="לא לשחרר", cond="לשחרר רק עם אישור חריגה בכתב", unk="אי אפשר להחליט עדיין: הכיסוי נמוך מדי", ok="לא נמצא חסם שחרור בהיקף שאומת",
  prov="זמני", na="לא נבדק", accepted="סיכונים שהתקבלו",
  mtext="לכל בקרה רלוונטית יש משקל 1 עד 5. עמידה מלאה מזכה במלוא המשקל, חלקית בחצי, כישלון באפס. בקרה שלא אומתה לא מקבלת ניקוד ולא נכנסת לציון, אלא מורידה את הכיסוי. ממצא קריטי פתוח מגביל את הציון ל-39 וממצא גבוה ל-69. מתחת ל-70% כיסוי הציון זמני והדירוג לא יעלה על C. הציון נועד לתעדף עבודה ואינו הוכחה שהמערכת מאובטחת.")}

def titles_he():
    p = os.path.join(HERE, "..", "references", "titles-he.psv")
    return dict(l.rstrip("\n").split("|", 1) for l in open(p, encoding="utf-8") if "|" in l) if os.path.exists(p) else {}

def catalog():
    out = []
    for line in open(CATALOG, encoding="utf-8"):
        line = line.rstrip("\n")
        if not line or line.startswith("#"): continue
        p = [x.replace("\\|", "|") for x in re.split(r"(?<!\\)\|", line)]
        if len(p) != 7: sys.exit(f"Bad catalog row: {line[:60]}")
        out.append(dict(id=p[0], surfaces=p[1].split(), weight=int(p[2]), evidence_type=p[3], title=p[4], verify=p[5], refs=p[6].split()))
    return out

def init(a):
    s = [x.strip() for x in a.surfaces.split(",") if x.strip()]
    bad = set(s) - set(SURFACES)
    if bad or not s: sys.exit(f"Unknown surface {sorted(bad)}. Choose from: {', '.join(SURFACES)}")
    if os.path.exists(a.out) and not a.force: sys.exit(f"{a.out} exists. Use --force to replace it.")
    ctr = [dict(id=c["id"], status="not_verified", evidence="", note="") for c in catalog() if "all" in c["surfaces"] or set(s) & set(c["surfaces"])]
    d = dict(name=a.name, lang=a.lang, date="", surfaces=s, scope="", summary="", limits=[], attack_chains=[], controls=ctr, findings=[], hardening=[], accepted_risks=[], sources=[])
    json.dump(d, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(ctr)} applicable controls written to {a.out}")

def problems(d):
    cat = {c["id"]: c for c in catalog()}; e = []; seen = set()
    want = {c["id"] for c in cat.values() if "all" in c["surfaces"] or set(d["surfaces"]) & set(c["surfaces"])}
    for c in d["controls"]:
        i = c.get("id")
        if i not in cat: e.append(f"{i}: unknown control"); continue
        if i in seen: e.append(f"{i}: listed twice")
        seen.add(i)
        if c.get("status") not in STATUS: e.append(f"{i}: status must be one of {STATUS}")
        if c.get("status") in CREDIT and not c.get("evidence"): e.append(f"{i}: '{c['status']}' needs evidence")
        if c.get("status") == "na" and not c.get("note"): e.append(f"{i}: 'na' needs a reason in note")
    for i in sorted(want - seen): e.append(f"{i}: applicable control was removed")
    linked, st = set(), {c.get("id"): c.get("status") for c in d["controls"]}
    ids = set()
    for n, f in enumerate(d["findings"], 1):
        k = f.get("id") or f"finding {n}"
        if k in ids: e.append(f"{k}: duplicate id")
        ids.add(k)
        for x in ("id", "title", "severity", "confidence", "controls", "harms", "evidence", "impact", "scenario", "fix", "verify", "phase"):
            if not f.get(x): e.append(f"{k}: missing {x}")
        if f.get("severity") not in SEV: e.append(f"{k}: bad severity")
        if f.get("confidence") not in ("confirmed", "likely"): e.append(f"{k}: confidence must be confirmed or likely. If you cannot decide, it is not a finding: leave the control not_verified and say what would decide it")
        if set(f.get("harms") or []) - set(HARMS): e.append(f"{k}: harms must be from {list(HARMS)}")
        if f.get("phase") not in ("now", "week", "month"): e.append(f"{k}: phase must be now, week or month")
        for c in f.get("controls", []):
            if c not in cat: e.append(f"{k}: unknown control {c}")
            elif st.get(c) in ("pass", "na") and not f.get("fixed"): e.append(f"{k}: open finding but {c} is '{st.get(c)}'")
            if not f.get("fixed"): linked.add(c)
    for i, s in st.items():
        if s == "fail" and i not in linked: e.append(f"{i}: 'fail' without a finding")
    blob = json.dumps(d, ensure_ascii=False)
    if re.search(r"AKIA[0-9A-Z]{16}|sk_live_\w{16}|gh[pousr]_\w{30}|BEGIN [A-Z ]*PRIVATE KEY|sb_secret_\w{16}|sk-(?:ant-|proj-)?[\w-]{24}", blob): e.append("A full secret appears in the assessment: mask it")
    return e

def score(d):
    cat = {c["id"]: c for c in catalog()}; dom = {}; tot = [0.0, 0, 0]
    for c in d["controls"]:
        if c["status"] == "na": continue
        w = cat[c["id"]]["weight"]; r = dom.setdefault(c["id"][:3], [0.0, 0, 0])
        for x in (r, tot):
            x[2] += w
            if c["status"] in CREDIT: x[0] += w * CREDIT[c["status"]]; x[1] += w
    pct = lambda r: round(100 * r[0] / r[1]) if r[1] else None
    cov = round(100 * tot[1] / tot[2]) if tot[2] else 0
    live = [f for f in d["findings"] if not f.get("fixed")]
    n = {s: sum(f["severity"] == s for f in live) for s in SEV}
    raw = pct(tot); final = raw
    if raw is not None:
        if n["critical"]: final = min(final, 39)
        elif n["high"]: final = min(final, 69)
    g = "-" if final is None else next(x for x, m in (("A", 90), ("B", 80), ("C", 70), ("D", 55), ("F", 0)) if final >= m)
    if cov < 70 and g in "AB": g = "C"
    v = "block" if n["critical"] else "cond" if n["high"] else "unk" if cov < 70 else "ok"
    return dict(raw=raw, final=final, coverage=cov, grade=g, verdict=v, counts=n,
                domains={k: dict(score=pct(r), coverage=round(100 * r[1] / r[2])) for k, r in dom.items()})

def harm(x, he): return HARMS[x] if he else x

def order(fs): return sorted(fs, key=lambda f: (SEV.index(f["severity"]), f["id"]))

def markdown(d, s, t, he):
    cat = {c["id"]: c for c in catalog()}; o = []; fs = order([f for f in d["findings"] if not f.get("fixed")])
    cell = lambda x: str(x).replace("|", "\\|").replace("\n", " ")
    o += [f"# {t['report']}: {d['name']}", "", f"{d.get('date','')} | {', '.join(d['surfaces'])}", "",
          f"**{t['score']}: {s['final'] if s['final'] is not None else t['na']}/100" + (f" ({t['prov']})" if s["coverage"] < 70 else "") + f"** | {t['grade']}: {s['grade']} | {t['coverage']}: {s['coverage']}%", "",
          f"**{t['verdict']}: {t[s['verdict']]}**", "", " | ".join(f"{t['sev'][k]}: {v}" for k, v in s["counts"].items()), "",
          f"## {t['summary']}", "", d.get("summary", ""), "", f"## {t['scope']}", "", d.get("scope", ""), ""]
    if fs: o += [f"## {t['plan']}", ""]
    for ph in ("now", "week", "month") if fs else ():
        o += [f"### {t[ph]}", ""] + ([f"{n}. {f['id']} {f['title']} ({t['effort']}: {f.get('effort','-')})" for n, f in enumerate([f for f in fs if f["phase"] == ph], 1)] or [t["none"]]) + [""]
    o += [f"## {t['domains']}", "", f"| {t['domain']} | {t['score']} | {t['coverage']} |", "|---|---|---|"]
    o += [f"| {DOMAINS[k][he]} | {v['score'] if v['score'] is not None else t['na']} | {v['coverage']}% |" for k, v in s["domains"].items()]
    if d.get("attack_chains"): o += ["", f"## {t['chains']}", ""] + [f"- {x}" for x in d["attack_chains"]]
    o += ["", f"## {t['findings']}", ""]
    for f in fs:
        o += [f"### {f['id']} [{t['sev'][f['severity']]}] {f['title']}", "", f"{t['confidence']}: {t['conf'][f['confidence']]} | {t['harms']}: {', '.join(harm(x, he) for x in f['harms'])} | {', '.join(f['controls'])} | {' '.join(sorted({r for c in f['controls'] for r in cat[c]['refs']}))}", ""]
        for k in ("evidence", "impact", "scenario", "fix", "verify"):
            if f.get(k): o += [f"**{t[k]}:** {f[k]}", ""]
        if f.get("sources"): o += [f"{t['sources']}: " + ", ".join(f["sources"]), ""]
    if not fs: o += [t["clean"], ""]
    if d.get("hardening"): o += [f"## {t['hardening']}", ""] + [f"- {x}" for x in d["hardening"]] + [""]
    nv = sorted([c for c in d["controls"] if c["status"] == "not_verified"], key=lambda c: -cat[c["id"]]["weight"])
    o += [f"## {t['unverified']} ({len(nv)})", "", f"| {t['control']} | {t['how']} |", "|---|---|"] + [f"| {c['id']} {cell(c.get('title') or cat[c['id']]['title'])} | {cell(c.get('note') or cat[c['id']]['verify'])} |" for c in nv]
    ps = [c for c in d["controls"] if c["status"] in ("pass", "partial")]
    o += ["", f"## {t['passed']} ({len(ps)})", "", f"| {t['control']} | {t['evidence']} |", "|---|---|"] + [f"| {c['id']} {cell(c.get('title') or cat[c['id']]['title'])} ({('חלקי' if he else 'partial') if c['status']=='partial' else ('עבר' if he else 'pass')}) | {cell(c['evidence'])} |" for c in ps]
    if d.get("accepted_risks"): o += ["", f"## {t['accepted']}", ""] + [f"- {x}" for x in d["accepted_risks"]]
    o += ["", f"## {t['limits']}", ""] + ([f"- {x}" for x in d.get("limits", [])] or [t["none"]])
    o += ["", f"## {t['method']}", "", t["mtext"], "", f"## {t['sources']}", ""] + ([f"- {x}" for x in d.get("sources", [])] or [t["none"]])
    return "\n".join(o) + "\n"

CSS = """:root{--b:#fff;--f:#1b1f24;--m:#5b6470;--l:#dfe3e8;--p:#f6f7f9;--critical:#b42318;--high:#b54708;--medium:#7a5c00;--low:#2b5c9e;--info:#5b6470}
@media(prefers-color-scheme:dark){:root{--b:#14171b;--f:#e8eaed;--m:#a0a8b3;--l:#323840;--p:#1d2126;--critical:#ff8a7d;--high:#ffb070;--medium:#e6cb6b;--low:#8fbcf5;--info:#a0a8b3}}
*{box-sizing:border-box}body{margin:0;background:var(--b);color:var(--f);font:16px/1.6 system-ui,"Segoe UI",Arial,sans-serif}main{max-width:860px;margin:auto;padding:28px 18px 60px}
h1{font-size:1.7rem;line-height:1.25;margin:0 0 4px}h2{font-size:1.25rem;margin:40px 0 10px;padding-top:14px;border-top:1px solid var(--l)}h3{font-size:1.05rem;margin:22px 0 6px}
.m{color:var(--m)}.top{display:flex;flex-wrap:wrap;gap:10px 34px;margin:20px 0 8px}.top b{display:block;font-size:1.9rem;line-height:1.2}
.verdict{background:var(--p);padding:12px 14px;border-radius:8px;font-weight:600}.sev{font-weight:700}
.critical{color:var(--critical)}.high{color:var(--high)}.medium{color:var(--medium)}.low{color:var(--low)}.info{color:var(--info)}
.wrap{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.93rem}th,td{text-align:start;padding:8px;border-bottom:1px solid var(--l);vertical-align:top;overflow-wrap:anywhere}
.bar{height:8px;background:var(--l);border-radius:4px;min-width:90px}.bar i{display:block;height:8px;border-radius:4px;background:var(--low)}
article{border:1px solid var(--l);border-radius:8px;padding:14px 16px;margin:12px 0}article h3{margin-top:0}dt{font-weight:600;margin-top:10px}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}a{color:var(--low);overflow-wrap:anywhere}
@media print{article{break-inside:avoid}}"""

def page(d, s, t, he):
    cat = {c["id"]: c for c in catalog()}; E = lambda x: html.escape(str(x)); A = lambda x: f'<span dir="auto">{E(x)}</span>'
    # A Hebrew sentence may start with a file path; dir="auto" would then lay it out left to right.
    R = lambda x: "rtl" if he and re.search("[\u0590-\u05ff]", str(x)) else "auto"
    def link(x):
        return re.sub(r"https?://[^\s<)]+", lambda m: f'<a dir="ltr" href="{m.group()}">{m.group()}</a>', E(x))
    fs = order([f for f in d["findings"] if not f.get("fixed")]); o = []
    fin = s["final"] if s["final"] is not None else "-"
    o.append(f'<h1>{t["report"]}: {A(d["name"])}</h1><p class="m">{E(d.get("date",""))} <span dir="ltr">{E(", ".join(d["surfaces"]))}</span></p>')
    o.append(f'<div class="top"><div><b>{fin}/100</b>{t["score"]}{" ("+t["prov"]+")" if s["coverage"]<70 else ""}</div><div><b>{s["grade"]}</b>{t["grade"]}</div><div><b>{s["coverage"]}%</b>{t["coverage"]}</div>')
    o += [f'<div><b class="{k}">{v}</b>{t["sev"][k]}</div>' for k, v in s["counts"].items()]
    o.append(f'</div><p class="verdict">{t["verdict"]}: {t[s["verdict"]]}</p><h2>{t["summary"]}</h2><p dir="{R(d.get("summary",""))}">{E(d.get("summary",""))}</p><h2>{t["scope"]}</h2><p dir="{R(d.get("scope",""))}">{E(d.get("scope",""))}</p>' + (f'<h2>{t["plan"]}</h2>' if fs else ""))
    for ph in ("now", "week", "month") if fs else ():
        li = "".join(f'<li><a href="#{E(f["id"])}">{E(f["id"])}</a> {A(f["title"])} <span class="m">({t["effort"]}: {A(f.get("effort","-"))})</span></li>' for f in fs if f["phase"] == ph)
        o.append(f'<h3>{t[ph]}</h3>' + (f"<ol>{li}</ol>" if li else f'<p>{t["none"]}</p>'))
    o.append(f'<h2>{t["domains"]}</h2><div class="wrap"><table><tr><th>{t["domain"]}</th><th>{t["score"]}</th><th></th><th>{t["coverage"]}</th></tr>')
    for k, v in s["domains"].items():
        sc = v["score"]; o.append(f'<tr><td>{DOMAINS[k][he]}</td><td>{sc if sc is not None else t["na"]}</td><td><div class="bar"><i style="width:{sc or 0}%"></i></div></td><td>{v["coverage"]}%</td></tr>')
    o.append("</table></div>")
    if d.get("attack_chains"): o.append(f'<h2>{t["chains"]}</h2><ul>' + "".join(f'<li dir="{R(x)}">{E(x)}</li>' for x in d["attack_chains"]) + "</ul>")
    o.append(f'<h2>{t["findings"]}</h2>' + ("" if fs else f'<p>{t["clean"]}</p>'))
    for f in fs:
        refs = " ".join(sorted({r for c in f["controls"] for r in cat[c]["refs"]}))
        o.append(f'<article id="{E(f["id"])}"><h3><span class="sev {f["severity"]}">{t["sev"][f["severity"]]}</span> {E(f["id"])} {A(f["title"])}</h3><p class="m">{t["confidence"]}: {t["conf"][f["confidence"]]}. {t["harms"]}: {", ".join(harm(x, he) for x in f["harms"])} <span dir="ltr">{E(", ".join(f["controls"]))} / {E(refs)}</span></p><dl>')
        o += [f'<dt>{t[k]}</dt><dd dir="{R(f[k])}">{link(f[k])}</dd>' for k in ("evidence", "impact", "scenario", "fix", "verify") if f.get(k)]
        if f.get("sources"): o.append(f'<dt>{t["sources"]}</dt>' + "".join(f"<dd>{link(x)}</dd>" for x in f["sources"]))
        o.append("</dl></article>")
    def table(h1, h2, rows):
        o.append(f'<div class="wrap"><table><tr><th>{h1}</th><th>{h2}</th></tr>' + "".join(f'<tr><td dir="{R(a)}">{E(a)}</td><td dir="{R(b)}">{E(b)}</td></tr>' for a, b in rows) + "</table></div>")
    nv = sorted([c for c in d["controls"] if c["status"] == "not_verified"], key=lambda c: -cat[c["id"]]["weight"])
    o.append(f'<h2>{t["unverified"]} ({len(nv)})</h2>'); table(t["control"], t["how"], [(c["id"] + " " + (c.get("title") or cat[c["id"]]["title"]), c.get("note") or cat[c["id"]]["verify"]) for c in nv])
    ps = [c for c in d["controls"] if c["status"] in ("pass", "partial")]
    o.append(f'<h2>{t["passed"]} ({len(ps)})</h2>'); table(t["control"], t["evidence"], [(c["id"] + " " + (c.get("title") or cat[c["id"]]["title"]) + ((" (חלקי)" if he else " (partial)") if c["status"] == "partial" else ""), c["evidence"]) for c in ps])
    for key, items in (("hardening", d.get("hardening", [])), ("accepted", d.get("accepted_risks", [])), ("limits", d.get("limits", []))):
        if items: o.append(f'<h2>{t[key]}</h2><ul>' + "".join(f'<li dir="{R(x)}">{E(x)}</li>' for x in items) + "</ul>")
    o.append(f'<h2>{t["method"]}</h2><p>{t["mtext"]}</p><h2>{t["sources"]}</h2><ul>' + "".join(f'<li dir="auto">{link(x)}</li>' for x in d.get("sources", [])) + "</ul>")
    return f'<!DOCTYPE html><html lang="{"he" if he else "en"}" dir="{"rtl" if he else "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{t["report"]}: {E(d["name"])}</title><style>{CSS}</style></head><body><main>{"".join(o)}</main></body></html>'

def main():
    for stream in (sys.stdout, sys.stderr):   # Hebrew and other text on a Windows console
        if hasattr(stream, "reconfigure"): stream.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = ap.add_subparsers(dest="c", required=True)
    i = sp.add_parser("init"); i.add_argument("--surfaces", required=True); i.add_argument("--name", required=True); i.add_argument("--lang", choices=["he", "en"], default="en"); i.add_argument("--out", default="assessment.json"); i.add_argument("--force", action="store_true")
    for n in ("check", "report"):
        q = sp.add_parser(n); q.add_argument("file")
        if n == "report": q.add_argument("--out-dir", default="security-report")
    a = ap.parse_args()
    if a.c == "init": return init(a)
    d = json.load(open(a.file, encoding="utf-8")); e = problems(d)
    if e:
        print(f"{len(e)} problem(s):"); [print(" -", x) for x in e]; sys.exit(1)
    s = score(d); print(json.dumps(s, ensure_ascii=False, indent=1))
    if a.c == "report":
        he = int(d.get("lang") == "he")
        if he:
            th = titles_he()
            for c in d["controls"]: c.setdefault("title", th.get(c["id"]))
        t = T["he" if he else "en"]; os.makedirs(a.out_dir, exist_ok=True)
        open(os.path.join(a.out_dir, "report.md"), "w", encoding="utf-8").write(markdown(d, s, t, he))
        open(os.path.join(a.out_dir, "report.html"), "w", encoding="utf-8").write(page(d, s, t, he))
        print(f"Wrote {a.out_dir}/report.md and report.html")

if __name__ == "__main__":
    main()
