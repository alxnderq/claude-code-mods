---
id: TASK-15
title: 'quick-look: ordenar hooks/ por carpetas sin cambiar el comportamiento'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T09:34:17Z'
updated_date: '2026-12-29T10:01:09Z'
field_updated_at:
  status: '2026-12-29T09:36:26.668Z'
  assignee: '2026-12-29T09:34:52.706Z'
  content: '2026-12-29T10:01:09.817Z'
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
  - at: '2026-12-29T09:36:26Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Solo mover archivos e imports: transcript, panel, tabs, bar, look. register, ask y same quedan en la raíz. Partir statusline.tsx va aparte.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 El panel, las pestañas, el transcript y la barra se ven y se usan como antes
- [x] #2 (Automated test) Las pruebas pasan igual que antes del movimiento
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

created: 2026-12-29T09:36:26Z

---

Aceptada por el usuario (TASK-15 cumple). Commit c27a761, versión 0.7.8.

---

created: 2026-12-29T10:01:09Z

---

Historial reescrito antes del primer push: el commit c27a761 ahora es 10e0e3f.

---
<!-- COMMENTS:END -->
