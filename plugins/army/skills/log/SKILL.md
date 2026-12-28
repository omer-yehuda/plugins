---
name: log
description: List past release checks (/army:countdown) and their answers in this project.
disable-model-invocation: true
---

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/mission-control/mission.js" list` and show the result as a table with columns: id, status (open or ruled), ruling, telemetry floor. If there are no countdowns, say so and mention `/army:countdown`. Add nothing else.
