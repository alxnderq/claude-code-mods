---
id: TASK-27
title: 'quick-look: compact cards on narrow terminals and summaries on folded cards'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-30T23:33:12Z'
updated_date: '2026-12-30T23:51:02Z'
field_updated_at:
  status: '2026-12-30T23:51:02.925Z'
  assignee: '2026-12-30T23:50:33.324Z'
  content: '2026-12-30T23:51:02.925Z'
labels:
  - quick-look
  - interfaz
dependencies: []
type: enhancement
ordinal: 25000
workflow_history:
  - at: '2026-12-30T23:33:12Z'
    status: En curso
  - at: '2026-12-30T23:50:33Z'
    from: En curso
    status: Por probar
  - at: '2026-12-30T23:51:02Z'
    author: '@claude'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On a phone (~72 columns) each card spends 3 spare rows. Under 110 columns drop the cards' vertical padding and keep one line between them. A folded BACKLOG or PROJECT card keeps a summary at the right of its title; the other cards already do.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Under 110 columns the cards have no blank row above or below their content, and one blank line between them
- [x] #2 From 110 columns up the cards look as before
- [x] #3 Folded, BACKLOG shows how many tasks each listed column holds and PROJECT shows the repository name; open, neither repeats it
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: @claude
created: 2026-12-30T23:43:10Z

---

Implemented, not committed. 361 tests pass, 0 fail; plugin validate passes with warnings. No screenshot: in the kitty capture at about 74 columns the whole-window panel never drew, by /panel or by a simulated press on [ Panel ], and /panel behaved the same with the change stashed. Stays in progress until tried on the phone with scripts/dev.

---

author: @claude
created: 2026-12-30T23:50:28Z

---

Phone capture sent by the user: the whole-window panel draws, cards are compact and folded PROJECT and BACKLOG show their summaries. Not covered: the look from 110 columns up, and BACKLOG and PROJECT open.

![Compact panel on the phone](/assets/task-27-ac1.jpg)

---

author: @claude
created: 2026-12-30T23:51:02Z

---

Accepted by the user; the desktop width is covered by tests only.

---
<!-- COMMENTS:END -->
