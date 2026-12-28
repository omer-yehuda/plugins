---
name: catalog
description: Rebuild the list of saved records that /army:recall searches.
disable-model-invocation: true
---

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/archive/archive.js" catalog` and show: the number of records, a table of shelves (plugin, folder, records, status), and any skipped folders with the reason. Add nothing else.
