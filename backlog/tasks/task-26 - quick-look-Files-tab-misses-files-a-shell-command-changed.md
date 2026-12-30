---
id: TASK-26
title: 'quick-look: Files tab misses files a shell command changed'
status: Pendiente
assignee: []
created_date: '2026-12-30T19:34:37Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: spike
ordinal: 24000
workflow_history:
  - at: '2026-12-30T19:34:37Z'
    status: Pendiente
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Seen on 2026-12-30 while taking README screenshots (Claude Code 2.1.358, Opus 5.6): Claude rewrote weather.py and tests/test_weather.py with heredocs in one Bash call that asked for permission, and the Files tab listed only docs/architecture.md. The README says shell changes show with Opus. Find out whether the mod or the README is wrong.
<!-- SECTION:DESCRIPTION:END -->
