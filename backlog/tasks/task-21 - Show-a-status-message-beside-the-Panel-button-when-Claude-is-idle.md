---
id: TASK-21
title: Show a status message beside the [ Panel ] button when Claude is idle
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-30T15:42:23Z'
updated_date: '2026-12-30T15:49:10Z'
field_updated_at:
  status: '2026-12-30T15:49:10.660Z'
  assignee: '2026-12-30T15:43:32.942Z'
  content: '2026-12-30T15:49:10.660Z'
labels:
  - quick-look
  - interfaz
dependencies: []
priority: medium
type: enhancement
ordinal: 19000
workflow_history:
  - at: '2026-12-30T15:42:23Z'
    status: En curso
  - at: '2026-12-30T15:43:32Z'
    from: En curso
    status: Por probar
  - at: '2026-12-30T15:49:10Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Request (2026-12-30): a 'waiting for input' message like the reference, changing with the project's situation. User chose rules (no model call): task waiting for their test, uncommitted changes, open todo steps, all clean.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 On the phone, a message beside [ Panel ] says what is waiting while Claude is idle, and goes while it works
- [x] #2 (Automated test) The message order is: todo, backlog task, uncommitted files, clean tree; the board updates with the panel closed
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-30T15:43:32Z

---

Rules only, no model call. Not committed yet. claude plugin test: 358 pass, 0 fail. Screenshot from a scripts/dev session narrowed to about 72 columns on the desktop; it does not show the working state or the phone. ![idle](/assets/task-21-ac1.png)

---

created: 2026-12-30T15:48:46Z

---

User's screenshots from the phone (herdr app, scripts/dev): idle shows the message, working hides it and keeps [ Panel ]. ![idle](/assets/task-21-idle.jpg) ![working](/assets/task-21-working.jpg)

---

created: 2026-12-30T15:49:10Z

---

Accepted by the user on 2026-12-30. Commit 85d1317, released as v0.7.15. No odd/tasks document.

---
<!-- COMMENTS:END -->
