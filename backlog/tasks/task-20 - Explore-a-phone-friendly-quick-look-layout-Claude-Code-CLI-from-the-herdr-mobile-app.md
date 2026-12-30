---
id: TASK-20
title: >-
  Explore a phone-friendly quick-look layout (Claude Code CLI from the herdr
  mobile app)
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-30T15:26:29Z'
updated_date: '2026-12-30T15:34:30Z'
field_updated_at:
  status: '2026-12-30T15:34:30.439Z'
  assignee: '2026-12-30T15:31:02.904Z'
  content: '2026-12-30T15:34:30.384Z'
labels:
  - quick-look
  - interfaz
dependencies: []
priority: medium
type: spike
ordinal: 18000
workflow_history:
  - at: '2026-12-30T15:26:29Z'
    status: Bloqueado
  - at: '2026-12-30T15:28:24Z'
    from: Bloqueado
    status: En curso
  - at: '2026-12-30T15:31:02Z'
    from: En curso
    status: Por probar
  - at: '2026-12-30T15:34:30Z'
    checked: {ac: [1, 2]}
  - at: '2026-12-30T15:34:30Z'
    from: Por probar
    status: Hecho
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Request (2026-12-30): can Claude Code CLI, used from the phone through the herdr mobile app, look similar to another agent shell? (The reference image stays out of the public repository.)

Findings: the phone is a terminal of about 72 columns, so the mod applies. No docked panel under 110 columns; [ Panel ] answers to a tap and opens it full window. StatusLine takes up to 5 rows under the prompt; no component pins a header at the top.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 On the phone, the bar takes two rows: model and context, then cost and usage, with meters and reset times
- [x] #2 (Automated test) With room for one row only, or from 110 columns, the bar stays one row
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-30T15:27:54Z

---

Phone screenshot of quick-look today (about 72 columns): the turn stats line and the Panel button already show. The bar drops the meters, token counts, cost and reset times; no project name, path or idle state. ![today](/assets/task-20-phone-today.jpg)

---

created: 2026-12-30T15:31:02Z

---

Two-row bar under 110 columns, not committed yet. claude plugin test: 356 pass, 0 fail. Screenshot from a scripts/dev session narrowed to about 72 columns on the desktop; it does not cover the phone itself. ![two rows](/assets/task-20-ac1.png)

---

created: 2026-12-30T15:32:57Z

---

User's screenshot from the phone (herdr app, scripts/dev): the bar shows in two rows with meters, token counts, cost and reset times. Tapping [ Panel ] not reported yet. ![phone](/assets/task-20-ac1.jpg)

---

created: 2026-12-30T15:34:02Z

---

User's screenshot from the phone: tapping [ Panel ] opens the panel full window, with its tabs and cards. ![panel](/assets/task-20-panel.jpg)

---

created: 2026-12-30T15:34:30Z

---

Accepted by the user on 2026-12-30. Commit 546e783, released as v0.7.14. No odd/tasks document.

---
<!-- COMMENTS:END -->
