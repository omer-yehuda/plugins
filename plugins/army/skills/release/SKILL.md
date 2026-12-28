---
name: release
description: Free the files this Claude session reserved with /army:claim.
argument-hint: ""
disable-model-invocation: true
---

# Release lanes

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/atc/atc.js" release --session "${CLAUDE_SESSION_ID}"
```

The script prints JSON with `released`: the callsigns that were freed (this includes any flights this session registered through `/army:clear`). Report them in one line, or say there was nothing to release.

Lanes are also released automatically when the session ends, and they expire after 2 hours without activity, so this is only needed to hand a path over early.
