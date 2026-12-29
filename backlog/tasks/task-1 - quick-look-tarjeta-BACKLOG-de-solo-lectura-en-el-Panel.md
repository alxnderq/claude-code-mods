---
id: TASK-1
title: 'quick-look: tarjeta BACKLOG de solo lectura en el Panel'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-28T00:29:38Z'
updated_date: '2026-12-29T06:42:25Z'
field_updated_at:
  status: '2026-12-29T06:42:25.086Z'
  assignee: '2026-12-29T06:31:44.056Z'
  content: '2026-12-29T06:42:25.086Z'
labels: []
dependencies: []
ordinal: 1000
workflow_history:
  - at: '2026-12-28T00:29:38Z'
    status: Pendiente
  - at: '2026-12-29T06:29:29Z'
    from: Pendiente
    status: En curso
  - at: '2026-12-29T06:31:44Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T06:42:25Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3, 4, 5]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Decidir tras unos días de prueba. En curso, Por probar y conteo del resto, solo en proyectos con backlog/. Mirar: si Claude mueve las tarjetas solo, si se abre backlog board seguido.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 En el Panel aparece la card BACKLOG con las tareas «En curso», «Por probar» y «Bloqueado», y el conteo de Pendiente y Hecho
- [x] #2 Al mover una tarea en backlog browser, la card cambia sola en unos segundos con el Panel abierto
- [x] #3 En un proyecto sin backlog/ no aparece la card
- [x] #4 (Automated test) Lectura de tareas, columnas y conteos; refresco sin herramientas
- [x] #5 La card BACKLOG sale encima de TASKS y cada título de card tiene su ícono
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-29: el usuario pide hacerla: vista rápida de «En curso» y «Por probar» en el Panel, con backlog.md como única fuente.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T06:31:44Z

---

336 tests pasan; validate pasa con advertencias (los 24 errores de tipos ya estaban antes). Solo lectura. Desde un worktree lee la copia del backlog de ese worktree. Sin commit.

---

created: 2026-12-29T06:33:53Z

---

Pedido del usuario al probar: BACKLOG arriba de TASKS e íconos en los títulos de las cards. 337 tests pasan. Sin commit.

---

created: 2026-12-29T06:38:14Z

---

Pedido del usuario: INTEGRATIONS queda compacta con todo conectado; solo lista los servidores con problema.

---

created: 2026-12-29T06:42:25Z

---

Aceptada por el usuario el 2026-12-29. Commit fb2a9b5, versión 0.7.3.

---
<!-- COMMENTS:END -->
