# AI features and coding agents

Two different subjects: AI inside the product (LLM-01 to 05, 08) and AI used to build it (LLM-06, 07).

## AI inside the product

### Start with the dangerous combination
Risk rises sharply when one flow has all three: **untrusted content**, **access to private data**, and **a way to act or send out**. Remove at least one, or put a deterministic check between them. Prompt injection is not reliably solved by filters or by telling the model to ignore instructions. Design so that a fooled model still cannot do serious harm.

### Trace
Source (user text, web page, email, PDF, image, database row, tool description, memory) to model to sink (tool, HTML, SQL, shell, URL, email, payment, other agent). For each tool: whose identity, which arguments the model may choose, reversible or not, spending limit, log.

### Controls that hold
- Tools run with the end user's permission, checked in the tool's server code. Tenant id comes from the session and never from the model.
- Small task-specific tools instead of `run_sql` or `http_request`. Allow-list destinations.
- Confirmation shows the actual recipient, amount and content, not the model's summary.
- Rendered output: no remote images or auto-opened links to arbitrary hosts, since data can leave in a URL.
- Structured output is validated by schema and then still authorised.
- Generated code runs in an isolated sandbox without credentials or open network.
- RAG filters by permission before retrieval, and deleted documents leave the index. Memory has provenance, expiry and user control.
- System prompts are public in effect. No keys, no hidden authorisation rules.
- Per-user token, step, time and money limits; hard provider cap; loop stop; kill switch.
- Logs contain prompts, so apply retention and redaction.

### Test safely
Use harmless markers in a test tenant, such as a document asking the assistant to add a specific word or call a mock tool. Repeat because behaviour varies. Assert on tool calls and data access rather than on pleasant wording.

### MCP and plugins
Treat a server as code with the user's access. Check publisher, transport, OAuth audience, token passthrough, local command launch, scope, tool description changes after approval, and data mixing between servers. Remote servers need authentication and Origin checks; local ones need least file access.

Map to OWASP LLM Top 10 2025 and OWASP Agentic Top 10 2026 (ASI01 goal hijack, ASI02 tool misuse, ASI03 identity and privilege, ASI04 supply chain, ASI05 code execution, ASI06 memory and context, ASI07 inter-agent communication, ASI08 cascading failure, ASI09 human trust, ASI10 rogue agents).

## AI used to build the product

### Configuration is executable (LLM-06)
Review as code: `AGENTS.md`, `CLAUDE.md`, `.cursor/rules`, `.cursorrules`, skills, `.claude/settings.json` hooks, `.mcp.json`, `.gemini`, `.codex`, `.vscode/tasks.json`, dev containers. Look for hidden Unicode, download and run, sending environment values, API base URL overrides, broad auto-approval and hooks at session start. Repository configuration has led to code execution and key theft (CVE-2025-59536, CVE-2026-21852), and worms used it in 2026. Read unfamiliar repositories before opening them in an agent.

### Reach (LLM-07)
- No production database or cloud admin in the agent's environment. Use a separate, scoped, short-lived identity.
- Sandbox with file and network limits. Ask before destructive commands, migrations, force push, deploy and package installation.
- Agents have deleted data when given production access: backups must be outside their credentials.
- A person reviews changes to auth, payment, permissions, crypto, CI, IaC and firmware.
- Do not paste live secrets into chats. A secret pasted into one should be rotated.

### Practical project rules for generated code
Offer these for the user's agent instructions:
1. Deny by default; name the owner check for each new endpoint.
2. Fail at startup if a secret is missing. No fallback values.
3. Never disable TLS, RLS, CORS or signature checks to clear an error. Stop and explain.
4. Prices, roles and tenant come from the server.
5. Prove a new dependency exists and is the intended one before adding it.
6. Add a two-user test with each new resource.
7. Never read or print `.env`.

Rules reduce mistakes. Tests, permissions and review enforce them.
