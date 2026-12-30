---
id: TASK-24
title: 'quick-look: document the missing sections in the README'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-30T17:22:07Z'
updated_date: '2026-12-30T18:04:08Z'
field_updated_at:
  status: '2026-12-30T18:04:05.804Z'
  assignee: '2026-12-30T18:00:58.464Z'
  content: '2026-12-30T18:04:08.494Z'
labels:
  - quick-look
  - docs
dependencies: []
priority: medium
type: docs
ordinal: 22000
workflow_history:
  - at: '2026-12-30T17:22:07Z'
    status: Pendiente
  - at: '2026-12-30T17:23:08Z'
    from: Pendiente
    status: En curso
  - at: '2026-12-30T18:00:58Z'
    from: En curso
    status: Por probar
  - at: '2026-12-30T18:04:05Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3, 4, 5]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Review of 0.7.16 (2026-12-30) against the code. Missing: the PROJECT card and the ~/.claude/statusline.sh contract (session input in ~/.cache/quick-look/sessions/<id>.json, mark in ~/.cache/quick-look/docked/<id>); the STATS, AGENTS, CHANGES and INTEGRATIONS cards; the bar's parts, color thresholds and what it drops when narrow; a section on the prompt area; automatic reload when settings.json changes; statusBar needs statusPanel. Wrong: the README says MCP servers are listed only when one is not connected (the card always shows the count). Stale manifest texts: statusPanel and contextWarnAt descriptions.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The README has a section for the prompt area
- [x] #2 The README explains every card of the Panel tab, including the status line script
- [x] #3 The README explains each part of the bar, its color thresholds and what it drops when narrow
- [x] #4 The README says colors reload by themselves and the mod does not change fonts
- [x] #5 (Automated test) The mod validates and its tests pass
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-30T18:00:58Z

---

README and plugin.json descriptions written, not committed. claude plugin test: 359 pass, 0 fail. validate: passed, with type warnings in code this change does not touch. No screenshot: the change is documentation; the new /config descriptions were not viewed on screen.

---

created: 2026-12-30T18:04:08Z

---

Accepted by the user on 2026-12-30. Commit 3e1f0fb.

---
<!-- COMMENTS:END -->
