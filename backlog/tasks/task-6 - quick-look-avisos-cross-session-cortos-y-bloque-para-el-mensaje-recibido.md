---
id: TASK-6
title: 'quick-look: avisos cross-session cortos y bloque para el mensaje recibido'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T06:01:31Z'
updated_date: '2026-12-29T06:05:30Z'
field_updated_at:
  status: '2026-12-29T06:05:30.990Z'
  assignee: '2026-12-29T06:03:36.744Z'
  content: '2026-12-29T06:05:30.990Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: feature
ordinal: 6000
workflow_history:
  - at: '2026-12-29T06:01:31Z'
    status: En curso
  - at: '2026-12-29T06:03:36Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T06:05:30Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Resumir los avisos de retención y liberación (session.append, puerta notice) y dibujar la fila «Message from» con barra y fondo. Viene de TASK-5.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Al retener la otra sesión un mensaje, el aviso sale en una sola línea
- [x] #2 Un mensaje recibido de otra sesión («Message from…») se ve dentro de un bloque con barra y fondo, sin huecos raros
- [x] #3 (Automated test) Los avisos conocidos se resumen y el resto queda igual
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T06:03:36Z

---

RED y luego GREEN en tests/notices.test.tsx; 333 tests pasan, validate pasa con advertencias. Sin commit. El test de filas que no son del usuario ya no incluye peer.

---

created: 2026-12-29T06:04:59Z

---

Captura del usuario: avisos cortos y mensaje recibido en bloque. ![resultado](/assets/task-6-result.png)

---

created: 2026-12-29T06:05:30Z

---

Aceptada el 2026-12-29. El ⏸ se cambió por ‖. Commit 667a298.

---
<!-- COMMENTS:END -->
