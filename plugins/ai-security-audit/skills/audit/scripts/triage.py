#!/usr/bin/env python3
"""Read-only triage for an AI-built codebase. Standard library only, no network.

Prints LEADS, not findings: each one must be confirmed by reading the code.
Never executes project code and never prints a full secret.

  python3 triage.py PROJECT [--history] [--json leads.json]
"""
import argparse, json, os, re, subprocess, sys
from collections import defaultdict

SKIP_DIRS = {".git", "node_modules", "vendor", "Pods", ".venv", "venv", "__pycache__", "bin", "obj",
             ".gradle", "target", "coverage", ".turbo", ".pio", "managed_components"}
MAX_BYTES = 3_000_000
MAX_HITS = 200      # per rule and file; anything beyond is reported, never dropped silently
CODE = r"\.(js|jsx|ts|tsx|mjs|cjs|vue|svelte|py|cs|java|kt|kts|swift|dart|go|rb|php|c|cc|cpp|h|hpp|ino|rs|sql|razor|cshtml|html)$"
ANY = r"."

# (control, severity hint, file regex, pattern, message)
RULES = [
 # secrets
 ("SEC-01", "critical", ANY, r"-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----", "Private key material"),
 ("SEC-01", "critical", ANY, r"\bAKIA[0-9A-Z]{16}\b", "AWS access key id"),
 ("SEC-01", "critical", ANY, r"\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}", "GitHub token"),
 ("SEC-01", "critical", ANY, r"\bsk_live_[A-Za-z0-9]{16,}|\brk_live_[A-Za-z0-9]{16,}", "Stripe live key"),
 ("SEC-01", "critical", ANY, r"\bsk-(?:ant-|proj-)?[A-Za-z0-9_\-]{24,}", "LLM provider key"),
 ("SEC-01", "critical", ANY, r"\bxox[abprs]-[A-Za-z0-9\-]{12,}", "Slack token"),
 ("DAT-03", "critical", ANY, r"\bsb_secret_[A-Za-z0-9_\-]{10,}", "Supabase secret key"),
 ("SEC-01", "high", ANY, r"\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp)://[^\s:/@'\"]+:[^\s@'\"$<{]{3,}@", "Connection string with password"),
 ("SEC-01", "high", CODE, r"(?i)\b[\w]*(?:password|passwd|secret|api_?key|auth_?token|private_?key)\w*\b\s*(?:=|:)\s*[\"'][^\"'\s${}<>]{8,}[\"']", "Hardcoded credential-like literal"),
 ("SEC-01", "high", ANY, r"(?:NEXT_PUBLIC|VITE|EXPO_PUBLIC|REACT_APP|NUXT_PUBLIC|PUBLIC)_[A-Z0-9_]*(?:SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|OPENAI|ANTHROPIC)[A-Z0-9_]*", "Public env prefix on a secret-looking name"),
 ("SEC-03", "critical", CODE, r"(?i)(?:secret|key|password|token)\w*\"?\]?\s*(?:\|\||\?\?|\bor\b)\s*[\"'][^\"']+[\"']", "Fallback value for a secret"),
 ("SEC-03", "critical", ANY, r"(?i)\b(?:supersecret(?:key|jwt)?|your[-_]?secret[-_]?key|change[-_]?me|mysecretkey|jwt[-_]?secret[-_]?key)\b", "Placeholder secret common in generated code"),
 # crypto
 ("CRY-01", "critical", CODE, r"(?i)(?:md5|sha1|sha256|sha512)[^\n]{0,60}passw|passw[^\n]{0,60}(?:createHash|md5|sha1|sha256|hashlib)", "Fast hash used near a password"),
 ("CRY-02", "high", CODE, r"(?i)aes[-_/]?(?:128|192|256)?[-_/]?ecb|CipherMode\.ECB|MODE_ECB|\bDESede\b|\brc4\b|createCipher\(", "Weak or unauthenticated cipher"),
 ("CRY-03", "high", CODE, r"(?i)\b(?:iv|nonce)\w*(?:\[[^\]]*\])?\s*=\s*(?:Buffer\.alloc\(|new byte\[|b?[\"'][^\"']{8,}[\"']|\{\s*0)", "Constant IV or nonce"),
 ("CRY-04", "high", CODE, r"(?i)(?:token|otp|code|secret|password|session|nonce|key)\w*[^\n;]{0,40}(?:Math\.random|random\.randint|random\.choice|new Random\(|\brand\(\)|\brandom\()", "Non-cryptographic randomness for a security value"),
 ("CRY-05", "critical", CODE, r"rejectUnauthorized\s*:\s*false|verify\s*=\s*False|InsecureSkipVerify\s*:\s*true|DangerousAcceptAnyServerCertificateValidator|ServerCertificateCustomValidationCallback[^\n]*true|setInsecure\s*\(|badCertificateCallback[^\n]*true|NODE_TLS_REJECT_UNAUTHORIZED|skip_cert_common_name_check\s*=\s*true", "TLS validation disabled"),
 # identity, brute force
 ("IDN-02", "critical", CODE, r"\bjwt[_.]?decode\s*\(|jwtDecode\s*\(|ValidateIssuerSigningKey\s*=\s*false|verify_signature[\"']?\s*:\s*False|algorithms?\s*[:=]\s*\[?[\"']none", "Token decoded without verification"),
 ("IDN-03", "medium", CODE, r"localStorage\.setItem\([^\n]*(?i:token|jwt|session)", "Session token in localStorage"),
 ("IDN-09", "high", ANY, r"(?i)(?:admin|user|test)@example\.com[^\n]{0,60}passw|passw[^\n]{0,30}[\"'](?:password123?|admin123?|123456)[\"']", "Default or seeded account"),
 ("BRF-03", "high", CODE, r"(?i)headers?[\[.(][^\n]{0,20}x-forwarded-for|trust proxy[\"']\s*,\s*true", "Client-controlled IP may feed the rate limiter"),
 # access control
 ("ACL-03", "high", CODE, r"(?:update|create|insert|upsert|Object\.assign)\w*\([^\n]{0,80}(?:\.\.\.)?(?:req\.body|request\.json\(\)|await req\.json\(\))", "Request body written directly to storage"),
 ("ACL-02", "high", CODE, r"(?i)user_metadata[^\n]{0,30}role|req\.(?:body|query|headers)\.?\[?[\"']?(?:role|is_?admin)", "Role taken from user-controlled data"),
 ("ACL-06", "high", CODE, r"(?:fetch|axios(?:\.\w+)?|got|needle(?:\.\w+)?|requests\.\w+|GetAsync|urlopen)\s*\(\s*(?:req\.|request\.|body\.|params\.|query\.|url\b|targetUrl|webhookUrl)", "Server fetch of a possibly user-supplied URL"),
 # injection
 ("INP-01", "critical", CODE, r"(?i)(?:query|execute|raw|FromSqlRaw|ExecuteSqlRaw|\$queryRawUnsafe|\$executeRawUnsafe)\w*\(\s*(?:\$\"|f[\"']|`[^`]*\$\{|[\"'][^\"'\n]*[\"']\s*\+)", "SQL built from strings"),
 ("INP-01", "high", CODE, r"[\"']?\$where[\"']?\s*:", "Database-side JavaScript filter: check for user input"),
 ("INP-02", "high", CODE, r"(?i)autoescape\s*[:=]\s*(?:false|off)", "Template auto-escaping disabled"),
 ("INP-02", "high", CODE, r"dangerouslySetInnerHTML|v-html=|\.innerHTML\s*=|Html\.Raw\(|\{@html", "Raw HTML sink"),
 ("INP-03", "critical", CODE, r"\beval\s*\(|new Function\s*\(|shell\s*=\s*True|os\.system\(|\bexec(?:Sync)?\(\s*(?:`|[\"'][^\"'\n]*[\"']\s*\+|req\.)", "Code or shell execution sink"),
 ("INP-05", "critical", CODE, r"pickle\.loads?\(|yaml\.load\((?![^)]*Safe)|BinaryFormatter|TypeNameHandling\.(?:All|Auto|Objects)|unserialize\(", "Unsafe deserialisation"),
 ("BIZ-01", "critical", CODE, r"(?i)(?:amount|price|total|unit_amount)\s*[:=]\s*(?:Math\.\w+\()?(?:req\.body|body|request|input|data)\.\w*(?:amount|price|total)", "Price taken from the client"),
 ("WEB-03", "high", CODE, r"(?i)Access-Control-Allow-Origin[^\n]{0,20}(?:\*|req\.|origin)|cors\(\s*\)|origin\s*:\s*true|SetIsOriginAllowed\([^\n]*true|allow_origins\s*=\s*\[[\"']\*", "Permissive CORS"),
 ("BIZ-04", "medium", CODE, r"(?i)debug\s*=\s*True|UseDeveloperExceptionPage|(?:send|json)\([^\n]{0,40}(?:err|error|e)\.stack", "Debug output or stack trace"),
 # data platforms
 ("DAT-02", "critical", r"(?i)rules|\.json$", r"allow\s+[\w, ]+:\s*if\s+true|[\"']\.(?:read|write)[\"']\s*:\s*(?:true|[\"']true)", "Open Firebase rule"),
 # infrastructure
 ("INF-01", "high", r"(?i)(compose.*\.ya?ml|\.tf|\.ya?ml|\.conf)$", r"0\.0\.0\.0/0|[\"']?(?:5432|3306|6379|27017|2375|1883):(?:5432|3306|6379|27017|2375|1883)", "Sensitive port or open range exposed"),
 ("INF-04", "high", r"(?i)(compose.*\.ya?ml|\.ya?ml)$", r"privileged:\s*true|docker\.sock", "Privileged container or Docker socket"),
 ("INF-05", "high", r"(?i)\.(tf|json|ya?ml|ts|py)$", r"[\"']?Actions?[\"']?\s*[:=]\s*\[?\s*[\"']\*[\"']|AdministratorAccess", "Wildcard cloud permission"),
 ("INF-06", "high", r"(?i)\.(tf|json|ya?ml|ts)$", r"(?i)auth(?:orization)?_?type[\"']?\s*[:=]\s*[\"']?NONE|public-read|block_public_\w+\s*=\s*false", "Public cloud resource"),
 # mobile, desktop
 ("MOB-02", "high", CODE, r"(?:AsyncStorage\.setItem|SharedPreferences|putString|UserDefaults[^\n]*set)\([^\n]*(?i:token|jwt|passw|secret)", "Sensitive value in plain mobile storage"),
 ("MOB-03", "high", r"(?i)(AndroidManifest\.xml|\.plist|network_security_config\.xml)$", r"usesCleartextTraffic=\"true\"|cleartextTrafficPermitted=\"true\"|NSAllowsArbitraryLoads", "Cleartext traffic allowed"),
 ("MOB-06", "high", r"(?i)AndroidManifest\.xml$", r"android:debuggable=\"true\"", "Debuggable release"),
 ("DSK-02", "critical", CODE, r"nodeIntegration\s*:\s*true|contextIsolation\s*:\s*false|webSecurity\s*:\s*false|sandbox\s*:\s*false", "Electron isolation disabled"),
 # iot
 ("IOT-01", "high", r"(?i)\.(ino|c|cc|cpp|h|hpp|py)$", r"(?i)#define\s+\w*(?:PASS|PSK|SECRET|TOKEN|KEY)\w*\s+\"[^\"]+\"|const char\s*\*\s*(?:const\s+)?\w*(?:pass|psk|secret|token)\w*\s*=\s*\"[^\"]+\"", "Credential compiled into firmware"),
 ("DSK-05", "high", r"(?i)\.(ino|c|cc|cpp|h|hpp)$", r"\b(?:strcpy|strcat|sprintf|gets)\s*\(|\bmemcpy\s*\([^;\n]*,\s*(?:len|length|n|size|payload_?len\w*)\s*\)", "Copy whose length needs a bounds check (firmware: see IOT-09)"),
 ("IOT-03", "critical", r"(?i)\.(ino|c|cc|cpp|h|hpp|py)$", r"(?i)httpUpdate\.update\(|ArduinoOTA\.begin|esp_https_ota\(|\"http://[^\"]+\.bin\"", "OTA path: confirm signature and anti-rollback"),
 ("IOT-06", "critical", r"(?i)\.(ino|c|cc|cpp|h|hpp|py|ya?ml|conf|js|ts)$", r"(?i)mqtt://|setServer\([^\n]*1883|\blistener\s+1883", "Plaintext MQTT"),
 ("IOT-07", "critical", r"(?i)\.(conf|ya?ml)$", r"(?i)allow_anonymous\s*[:=]?\s*true", "Broker accepts anonymous clients"),
 # supply chain, agent config
 ("SUP-04", "high", r"\.github/workflows/.*\.ya?ml$", r"uses:\s*(?!\./)[\w.\-]+/[\w.\-/]+@(?![0-9a-f]{40}\b)\S+", "Action not pinned to a commit SHA"),
 ("SUP-04", "critical", r"\.github/workflows/.*\.ya?ml$", r"pull_request_target|\$\{\{\s*github\.event\.(?:issue|pull_request|comment)\.(?:title|body)", "Workflow handles untrusted input"),
 ("SUP-03", "medium", r"package\.json$", r"\"(?:pre|post)?install\"\s*:", "Install script"),
]
RULES = [(c, s, re.compile(f), re.compile(p), m) for c, s, f, p, m in RULES]
AGENT_FILES = re.compile(r"(?i)(^|/)(AGENTS\.md|CLAUDE\.md|GEMINI\.md|SKILL\.md|\.cursorrules|\.windsurfrules|\.mcp\.json|copilot-instructions\.md)$|(^|/)(\.claude|\.cursor|\.gemini|\.codex|\.vscode)/")
HIDDEN = re.compile("[\u200b-\u200d\u2060\u202a-\u202e\u2066-\u2069\U000e0000-\U000e007f]")
AGENT_RISK = re.compile(r"(?i)\"hooks\"|\"command\"\s*:|BASE_URL|curl\s|wget\s|enableAllProjectMcpServers|bypassPermissions|runOn\"?\s*:\s*\"folderOpen")
SECRET_CTRL = {"SEC-01", "SEC-02", "SEC-03", "DAT-03", "IDN-09", "IOT-01"}

URL_PASSWORD = re.compile(r"://([^:/@\s]*):[^@\s]+@")
NAMED_VALUE = re.compile(r"(?i)((?:passw|pwd|secret|token|api_?key|jwt|session|psk)\w*[\"']?\s*[,:=]\s*[\"'])([^\"']{3})[^\"']+")

def mask(text, control):
    # The cut comes last: cutting first could leave half a password that no rule recognises.
    text = URL_PASSWORD.sub(r"://\1:...masked@", text.strip()[:2000])
    text = NAMED_VALUE.sub(r"\1\2...masked", text)[:220]
    if control not in SECRET_CTRL:
        # A line may contain a credential even when another rule matched it.
        return re.sub(r"[A-Za-z0-9_\-+/=]{28,}", lambda m: m.group()[:4] + "...masked", text)
    text = re.sub(r"([\"'])([^\"']{4,})\1", lambda m: m.group(1) + m.group(2)[:3] + "...masked" + m.group(1), text)
    text = re.sub(r"((?:^|\s)[A-Z][A-Z0-9_]*=)(\S{4})\S+", r"\1\2...masked", text)
    return re.sub(r"[A-Za-z0-9_\-+/]{16,}", lambda m: m.group() if re.fullmatch(r"[A-Z_]+|[a-z_]+", m.group()) else m.group()[:4] + "...masked", text)

def files(root):
    for d, dirs, names in os.walk(root, followlinks=False):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        for n in names:
            p = os.path.join(d, n)
            if os.path.islink(p): continue
            yield p, os.path.relpath(p, root).replace(os.sep, "/")

def read(p):
    try:
        if os.path.getsize(p) > MAX_BYTES: return None
        raw = open(p, "rb").read()
        return None if b"\0" in raw[:4096] else raw.decode("utf-8", "replace")
    except OSError:
        return None

def surfaces(rels, texts):
    j, s = "\n".join(rels), set()
    has = lambda pat, t: re.search(pat, t, re.I | re.M)
    pk = "\n".join(t for r, t in texts.items() if re.search(r"(package\.json|requirements.*\.txt|pyproject\.toml|\.csproj|pubspec\.yaml|platformio\.ini|build\.gradle(\.kts)?|Podfile|go\.mod)$", r))
    if has(r"\.(html|jsx|tsx|vue|svelte|cshtml|razor)$", j) or has(r"\"(next|react-dom|vue|svelte)\"", pk): s.add("web")
    if has(r"\"(express|fastify|koa|@nestjs/core|hono|next)\"|fastapi|flask|django|Microsoft\.AspNetCore|Sdk\.Web", pk) or has(r"(^|/)(api|routes|controllers|functions)/", j): s.add("api")
    if has(r"(^|/)(Dockerfile|docker-compose.*|compose\.ya?ml|serverless\.ya?ml|template\.ya?ml|cdk\.json|nginx.*\.conf|mosquitto\.conf|Procfile)$|\.(tf|bicep)$|(^|/)k8s/", j): s.add("server")
    if has(r"supabase|firebase|appwrite|pocketbase", pk + "\n" + j): s.add("baas")
    if has(r"AndroidManifest\.xml|\.xcodeproj|Info\.plist|pubspec\.yaml|\.(swift|kt)$", j) or has(r"react-native|\"expo\"|capacitor", pk): s.add("mobile")
    if has(r"\"electron\"|tauri|UseWPF|UseWindowsForms|PyQt|PySide", pk) or has(r"src-tauri/", j): s.add("desktop")
    if has(r"\.ino$|platformio\.ini|sdkconfig|mosquitto\.conf|\.(ld|dts)$|prj\.conf", j) or has(r"paho-mqtt|\"mqtt\"|esp-idf|arduino", pk): s.add("iot")
    if has(r"openai|anthropic|langchain|\"ai\"|llamaindex|modelcontextprotocol|semantic.?kernel|bedrock", pk): s.add("ai")
    return sorted(s) or ["desktop"]

def sql_checks(texts):
    out, tables, rls = [], {}, set()
    for r, t in sorted(texts.items()):
        if not r.endswith(".sql"): continue
        clean = re.sub(r"--[^\n]*", "", t)
        line = lambda pos: clean.count("\n", 0, pos) + 1
        name = r"(?:\"?(\w+)\"?\.)?\"?(\w+)\"?"
        for m in re.finditer(r"(?i)create\s+table\s+(?:if\s+not\s+exists\s+)?" + name, clean):
            if (m.group(1) or "public").lower() == "public": tables[m.group(2).lower()] = (r, line(m.start()))
        for m in re.finditer(r"(?i)alter\s+table\s+(?:only\s+)?(?:if\s+exists\s+)?" + name + r"\s+(enable|disable)\s+row\s+level", clean):
            (rls.add if m.group(3).lower() == "enable" else rls.discard)(m.group(2).lower())
        for m in re.finditer(r"(?is)create\s+policy.*?;", clean):
            if re.search(r"(?i)(using|with\s+check)\s*\(\s*true\s*\)", m.group()):
                out.append(("DAT-02", "high", r, line(m.start()), "Policy is always true: check whether the table is meant to be public", re.sub(r"\s+", " ", m.group())[:160]))
            if "user_metadata" in m.group():
                out.append(("DAT-02", "critical", r, line(m.start()), "Policy trusts user-editable metadata", re.sub(r"\s+", " ", m.group())[:160]))
        for m in re.finditer(r"(?is)create\s+(?:or\s+replace\s+)?function.*?(\$\w*\$).*?\1[^;]*;", clean):
            if re.search(r"(?i)security\s+definer", m.group()) and not re.search(r"(?i)set\s+search_path", m.group()):
                out.append(("DAT-04", "high", r, line(m.start()), "SECURITY DEFINER without fixed search_path", m.group()[:120].replace("\n", " ")))
        for m in re.finditer(r"(?is)create\s+(?:or\s+replace\s+)?view.*?;", clean):
            if "security_invoker" not in m.group().lower():
                out.append(("DAT-04", "medium", r, line(m.start()), "View may bypass RLS (no security_invoker)", re.sub(r"\s+", " ", m.group())[:120]))
    for t, (r, l) in sorted(tables.items()):
        if t not in rls: out.append(("DAT-01", "critical", r, l, f"Table '{t}' has no ENABLE ROW LEVEL SECURITY in the repo: check live state", ""))
    return out

def git(root, *a):
    try:
        return subprocess.run(["git", "-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null", "-C", root, *a],
                              capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300)
    except (OSError, subprocess.TimeoutExpired):
        return None

def history(root):
    out, seen = [], set()
    r = git(root, "log", "--all", "-p", "--no-ext-diff", "--no-textconv", "--unified=0", "--format=@@C %h %ad", "--date=short")
    if not r or r.returncode: return out, False
    commit = path = ""
    rules = [x for x in RULES if x[0] in ("SEC-01", "DAT-03") and x[1] == "critical"]
    for line in r.stdout.splitlines():
        if line.startswith("@@C "): commit = line[4:]
        elif line.startswith("+++ "): path = line[6:]
        elif line.startswith("+"):
            for c, s, f, p, m in rules:
                h = p.search(line)
                if h and h.group() not in seen:
                    seen.add(h.group()); out.append(("SEC-02", s, f"{path} @ {commit}", 0, m + " in git history: rotate it", mask(line[1:], "SEC-01")))
    return out, True

def main():
    for stream in (sys.stdout, sys.stderr):   # Hebrew and other text on a Windows console
        if hasattr(stream, "reconfigure"): stream.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("root"); ap.add_argument("--history", action="store_true"); ap.add_argument("--json")
    a = ap.parse_args(); root = os.path.abspath(a.root)
    if not os.path.isdir(root): sys.exit(f"Not a folder: {root}")
    texts, rels, skipped, leads, capped = {}, [], [], [], []
    for p, r in files(root):
        rels.append(r); t = read(p)
        if t is None: skipped.append(r)
        else: texts[r] = t
    for r, t in texts.items():
        if re.search(r"(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|\.min\.js\.map)$", r): continue
        for c, s, f, p, m in RULES:
            if not f.search(r): continue
            hits = list(p.finditer(t))
            if len(hits) > MAX_HITS: capped.append(f"{r}: {m} ({len(hits)} matches, first {MAX_HITS} listed)")
            for h in hits[:MAX_HITS]:
                b = t.rfind("\n", 0, h.start()) + 1; e = t.find("\n", h.end()); e = len(t) if e < 0 else e
                # In a minified file show only the match neighbourhood.
                snip = t[b:e] if e - b < 400 else t[max(b, h.start() - 40):h.end() + 40]
                leads.append((c, s, r, t.count("\n", 0, h.start()) + 1, m, mask(snip.replace("\n", " "), c)))
        if AGENT_FILES.search(r):
            if HIDDEN.search(t): leads.append(("LLM-06", "critical", r, 1, "Hidden or bidirectional Unicode in an agent instruction file", ""))
            for h in list(AGENT_RISK.finditer(t))[:5]:
                leads.append(("LLM-06", "medium", r, t.count("\n", 0, h.start()) + 1, "Agent config can run commands or redirect traffic: review", mask(t[h.start():h.end() + 80].split("\n")[0], "LLM-06")))
        if re.search(r"(^|/)Dockerfile", r) and not re.search(r"(?mi)^USER\s+(?!root|0)", t):
            leads.append(("INF-04", "medium", r, 1, "Container has no non-root USER", ""))
    leads += sql_checks(texts)
    env = [r for r in rels if re.search(r"(^|/)\.env(\.|$)", r) and not re.search(r"example|sample|template", r)]
    tracked = git(root, "ls-files", "--", *env) if env else None
    for r in env:
        if tracked and tracked.returncode == 0 and r in tracked.stdout.split("\n"):
            leads.append(("SEC-01", "critical", r, 1, "Environment file is tracked by git", ""))
    if any(r.endswith("package.json") for r in rels) and not any(re.search(r"(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$", r) for r in rels):
        leads.append(("SUP-03", "medium", "package.json", 1, "No lockfile", ""))
    hist_ok = None
    if a.history:
        h, hist_ok = history(root); leads += h
    rank = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    leads = sorted(set(leads), key=lambda x: (rank[x[1]], x[0], x[2], x[3]))
    surf = surfaces(rels, texts)
    keys = ("control", "severity_hint", "file", "line", "message", "snippet")
    res = {"root": root, "surfaces": surf, "files_read": len(texts), "files_not_read": skipped, "git_history_scanned": hist_ok, "capped": capped,
           "leads": [dict(zip(keys, l)) for l in leads]}
    if a.json: open(a.json, "w", encoding="utf-8").write(json.dumps(res, ensure_ascii=False, indent=1))
    print(f"Surfaces guessed: {', '.join(surf)}  (confirm by hand)")
    print(f"Files read: {len(texts)}; not read (binary or large): {len(skipped)}; git history: {'scanned' if hist_ok else 'NOT scanned'}")
    print(f"Leads: {len(leads)}. These are leads to verify, not findings.\n")
    for x in capped: print(f"Too many to list: {x}")
    group = defaultdict(list)
    for l in leads: group[(l[1], l[0], l[4])].append(l)
    for (s, c, m), ls in group.items():
        print(f"[{s}] {c} {m} ({len(ls)})")
        for l in ls[:6]: print(f"    {l[2]}:{l[3]}  {l[5]}")
        if len(ls) > 6: print(f"    ... {len(ls) - 6} more" + (" in the JSON" if a.json else "; use --json"))

if __name__ == "__main__":
    main()
