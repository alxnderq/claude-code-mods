---
id: TASK-25
title: 'quick-look: screenshots for every README section and card'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-30T19:29:04Z'
updated_date: '2026-12-30T19:35:18Z'
field_updated_at:
  status: '2026-12-30T19:35:18.232Z'
  assignee: '2026-12-30T19:34:48.792Z'
  content: '2026-12-30T19:35:18.232Z'
labels:
  - quick-look
  - docs
dependencies: []
priority: medium
type: docs
ordinal: 23000
workflow_history:
  - at: '2026-12-30T19:29:04Z'
    status: En curso
  - at: '2026-12-30T19:34:48Z'
    from: En curso
    status: Por probar
  - at: '2026-12-30T19:35:18Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3, 4, 5]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User request: the README lacks screenshots of each section and card. Retake the outdated full-session shot and add shots of the missing cards, tabs, the full-window changes view and the skins, from a temporary sample project.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The full-session screenshot shows the current bar and panel
- [x] #2 BACKLOG, TASKS, CONTEXT and USAGE cards have a screenshot
- [x] #3 Prompts, Files and Docs tabs have a screenshot
- [x] #4 The full-window changes view, herdr-core agents and skins have a screenshot
- [x] #5 No screenshot shows private data
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-30T19:34:48Z

---

Screenshots taken from a real session on a temporary sample project (user settings, hooks and MCP servers left out). The herdr-core agents are sample data from a stub hc. Not covered: an opened agent's screen (needs a click). Evidence: ![full](/assets/task-25-ac1.png) ![crops](/assets/task-25-acs2-4.png)

---

created: 2026-12-30T19:35:18Z

---

Accepted by the user on 2026-12-30. Commit 0b24324.

---
<!-- COMMENTS:END -->
