---
name: mode
description: Choose how strong, and how costly, the models are: eco, lean or full.
argument-hint: "[eco|lean|full]"
disable-model-invocation: true
---

Run:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/army.js" mode "$ARGUMENTS" --data "${CLAUDE_PLUGIN_DATA}"
```

The output includes `models`, the resolved unit→model map. Reply with the mode and a compact summary of that map, grouped by model.
- **eco** (fewest tokens): Sonnet only for engineering, rescue, defense, legal, ops and the inspector-general; every other unit runs on Haiku. HQ also runs smaller missions: fewer units, shorter SITREPs, no optional units.
- **lean** (default): no unit runs on Opus.
- **full** (uses the most tokens): critical units run on Opus.

In **full** mode HQ still runs on the main session's model; `/model opus` moves HQ to Opus as well, which uses more tokens again. Say this only if the user asks about HQ's model.

If a mission is active, this command asks for approval (the safety gate protects the army's settings during missions).
