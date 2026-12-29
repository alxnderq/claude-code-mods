---
id: TASK-15
title: 'quick-look: ordenar hooks/ por carpetas sin cambiar el comportamiento'
status: En curso
assignee:
  - '@claude'
created_date: '2026-12-29T09:34:17Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: chore
ordinal: 15000
workflow_history:
  - at: '2026-12-29T09:34:17Z'
    status: En curso
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Solo mover archivos e imports: transcript, panel, tabs, bar, look. register, ask y same quedan en la raíz. Partir statusline.tsx va aparte.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 El panel, las pestañas, el transcript y la barra se ven y se usan como antes
- [ ] #2 (Automated test) Las pruebas pasan igual que antes del movimiento
<!-- AC:END -->
