---
id: TASK-12
title: 'quick-look: avisar al agente las tareas que se movieron en el tablero'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T08:48:01Z'
updated_date: '2026-12-29T08:51:36Z'
field_updated_at:
  status: '2026-12-29T08:51:36.622Z'
  assignee: '2026-12-29T08:50:00.367Z'
  content: '2026-12-29T08:51:36.622Z'
labels:
  - quick-look
dependencies: []
references:
  - plugins/quick-look/hooks/backlog.ts
priority: medium
type: feature
ordinal: 12000
workflow_history:
  - at: '2026-12-29T08:48:01Z'
    status: En curso
  - at: '2026-12-29T08:50:00Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T08:51:36Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Pedido del usuario: si mueve una tarea en backlog board o browser, el agente se entera en el siguiente mensaje. Se compara contra el tablero como quedó al terminar el último turno, para no avisar lo que movió el propio agente. Solo avisa: no marca criterios ni cambia estados.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Al mover una tarea en backlog browser y escribir un mensaje, el agente sabe qué tarea pasó de qué estado a cuál
- [x] #2 (Automated test) Lo que mueve el propio agente durante su turno no se avisa
- [x] #3 (Automated test) Sin cambios o sin backlog no se agrega nada al mensaje
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T08:50:00Z

---

Evidencia (sesión real de scripts/dev; la tarea se movió editando su archivo desde fuera, como hace el browser, y luego se envió un mensaje). ![aviso al agente](/assets/task-12-ac1.png)

| # | Evidencia | Qué mirar | Cubre |
|---|---|---|---|
| 1 | task-12-ac1.png | El agente cita «TASK-1 (Pendiente → Bloqueado)», el mismo cambio que muestra la card | Parcial: el movimiento no se hizo desde backlog browser. Para probarlo: mové una tarea ahí y escribí «¿qué se movió?» en una sesión de scripts/dev |
| 2 | solo test | — | No en pantalla |
| 3 | solo test | — | No en pantalla |

claude plugin test: 342 pasan, 0 fallan. Sin commit ni release.

---

created: 2026-12-29T08:51:36Z

---

El usuario movió TASK-11 en el tablero, el agente lo recibió y aceptó la tarea (2026-12-29). Versión 0.7.5.

---
<!-- COMMENTS:END -->
