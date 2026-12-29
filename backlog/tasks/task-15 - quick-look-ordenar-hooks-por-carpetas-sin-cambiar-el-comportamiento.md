---
id: TASK-15
title: 'quick-look: ordenar hooks/ por carpetas sin cambiar el comportamiento'
status: Por probar
assignee:
  - '@alexander'
created_date: '2026-12-29T09:34:17Z'
updated_date: '2026-12-29T09:34:52Z'
field_updated_at:
  status: '2026-12-29T09:34:52.706Z'
  assignee: '2026-12-29T09:34:52.706Z'
  content: '2026-12-29T09:34:52.762Z'
labels:
  - quick-look
dependencies: []
references:
  - plugins/quick-look/hooks
priority: medium
type: chore
ordinal: 15000
workflow_history:
  - at: '2026-12-29T09:34:17Z'
    status: En curso
  - at: '2026-12-29T09:34:52Z'
    from: En curso
    status: Por probar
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

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T09:34:52Z

---

Rama refactor/quick-look-folders: 30 archivos movidos a transcript, panel, tabs, bar y look; solo cambian rutas e imports.

| # | Evidencia | Qué mirar | Cubre |
|---|---|---|---|
| 1 | task-15-ac1.png | Panel, pestañas, barra y encabezado dibujados desde las carpetas nuevas | Parcial: no muestra bloques de la conversación, otras pestañas ni interacciones. Probalo usando una sesión de scripts/dev |
| 2 | claude plugin test | 342 pasan, 0 fallan, las mismas que antes | Sí |

![sesión con las carpetas nuevas](/assets/task-15-ac1.png)

---
<!-- COMMENTS:END -->
