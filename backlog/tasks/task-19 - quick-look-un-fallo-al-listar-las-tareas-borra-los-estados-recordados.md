---
id: TASK-19
title: 'quick-look: un fallo al listar las tareas borra los estados recordados'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T10:17:04Z'
updated_date: '2026-12-29T10:20:33Z'
field_updated_at:
  status: '2026-12-29T10:20:33.369Z'
  assignee: '2026-12-29T10:18:30.755Z'
  content: '2026-12-29T10:20:33.369Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: bug
ordinal: 17000
workflow_history:
  - at: '2026-12-29T10:17:04Z'
    status: Pendiente
  - at: '2026-12-29T10:17:45Z'
    from: Pendiente
    status: En curso
  - at: '2026-12-29T10:18:30Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T10:20:33Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Advertencia de la revisión review-6e1b82c4d3b27a6a, presente en 0.7.11: si listar backlog/tasks falla una vez, la lista queda vacía, se olvidan todos los estados y un movimiento hecho en ese momento no se avisa (panel/backlog.ts:122). Un listado fallido debería contar como no haber mirado.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 (Automated test) Si no se pueden listar las tareas, se conservan los estados y el movimiento se avisa en la siguiente mirada
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T10:18:30Z

---

Rama fix/failed-task-listing. La prueba nueva falló primero; ahora 350 pasan, 0 fallan. No se ve en pantalla: no lleva captura.

---

created: 2026-12-29T10:20:33Z

---

Aceptada por el usuario; versión 0.7.12.

---
<!-- COMMENTS:END -->
