---
id: TASK-19
title: 'quick-look: un fallo al listar las tareas borra los estados recordados'
status: En curso
assignee:
  - '@claude'
created_date: '2026-12-29T10:17:04Z'
updated_date: '2026-12-29T10:17:45Z'
field_updated_at:
  status: '2026-12-29T10:17:45.556Z'
  assignee: '2026-12-29T10:17:45.556Z'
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
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Advertencia de la revisión review-6e1b82c4d3b27a6a, presente en 0.7.11: si listar backlog/tasks falla una vez, la lista queda vacía, se olvidan todos los estados y un movimiento hecho en ese momento no se avisa (panel/backlog.ts:122). Un listado fallido debería contar como no haber mirado.
<!-- SECTION:DESCRIPTION:END -->
