---
name: map
description: Make an interactive page of the army: its units, its playbooks and how a mission runs. Works offline.
disable-model-invocation: true
---

Run:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/build-map.js" --out ".army/army-map.html"
```

The map is generated from the installed plugin's own files. Tell the user the absolute path of the file. If they ask you to open it, use `open` on macOS, `xdg-open` on Linux, or `start ""` on Windows.

The same map is published at https://omer-yehuda.github.io/plugins/
