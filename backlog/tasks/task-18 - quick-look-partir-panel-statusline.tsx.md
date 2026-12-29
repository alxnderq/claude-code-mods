---
id: TASK-18
title: 'quick-look: partir panel/statusline.tsx'
status: Por probar
assignee:
  - '@alexander'
created_date: '2026-12-29T09:59:41Z'
updated_date: '2026-12-29T10:20:04Z'
field_updated_at:
  status: '2026-12-29T10:20:04.244Z'
  assignee: '2026-12-29T10:20:04.244Z'
  content: '2026-12-29T10:20:04.306Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: chore
ordinal: 4000
workflow_history:
  - at: '2026-12-29T09:59:41Z'
    status: Pendiente
  - at: '2026-12-29T10:09:17Z'
    from: Pendiente
    status: En curso
  - at: '2026-12-29T10:20:04Z'
    from: En curso
    status: Por probar
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Pendiente tras TASK-15: panel/statusline.tsx sigue siendo el archivo grande (~970 líneas). Separar por responsabilidad sin cambiar el comportamiento.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 El panel y sus cards se ven y se pliegan como antes
- [ ] #2 (Automated test) Las pruebas pasan igual que antes de partir el archivo
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T10:20:04Z

---

Rama refactor/split-statusline (sobre fix/failed-task-listing). statusline.tsx pasa de 956 a 679 líneas: rows.ts (filas y colores ANSI), cards.tsx (dibujo de cards) y pane.ts (funciones del panel). 350 pruebas pasan; las advertencias de tipos son 25 antes y 25 después. El cuerpo de registro y dibujo sigue en statusline.tsx: comparte variables y partirlo cambia más que el orden.

| Evidencia | Qué mirar | Cubre |
|---|---|---|
| task-18-ac1.png | Panel y cards dibujadas desde cards.tsx | Parcial: no muestra plegar una card; probalo con un clic en el título |

![panel tras partir el archivo](/assets/task-18-ac1.png)

---
<!-- COMMENTS:END -->
