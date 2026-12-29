---
id: TASK-9
title: 'quick-look: la card BACKLOG lista las pendientes cuando no hay tareas activas'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T07:38:21Z'
updated_date: '2026-12-29T07:41:14Z'
field_updated_at:
  status: '2026-12-29T07:41:14.818Z'
  assignee: '2026-12-29T07:39:07.659Z'
  content: '2026-12-29T07:41:14.818Z'
labels:
  - quick-look
dependencies: []
references:
  - plugins/quick-look/hooks/backlog.ts
priority: medium
type: enhancement
ordinal: 9000
workflow_history:
  - at: '2026-12-29T07:38:21Z'
    status: En curso
  - at: '2026-12-29T07:39:07Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T07:41:14Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Pedido del usuario: con las columnas del medio vacías, listar hasta 4 tareas de Pendiente en lugar de solo contarlas. Con trabajo activo la card queda como está.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Sin tareas En curso, Por probar ni Bloqueado, la card BACKLOG lista hasta 4 pendientes y el total
- [x] #2 Con alguna tarea activa, Pendiente solo aparece contada
- [x] #3 (Automated test) Ambos casos cubiertos en backlog.test.tsx
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T07:39:07Z

---

#3: claude plugin test, 339 pasan y 0 fallan; el caso nuevo falló antes del cambio. validate pasa con advertencias. Sin commit ni release: la versión estable no cambia hasta aceptar.

---

created: 2026-12-29T07:40:46Z

---

Evidencia automática (sesión real de scripts/dev sobre un proyecto de prueba, 5 pendientes y 1 hecha): #1. ![card BACKLOG](/assets/task-9-ac1.png) #2 solo está cubierto por el test automático.

---

created: 2026-12-29T07:41:14Z

---

Aceptada por el usuario el 2026-12-29. Versión 0.7.4.

---
<!-- COMMENTS:END -->
