---
id: TASK-14
title: >-
  quick-look: avisos de la revisión sobre el aviso de tareas movidas y
  scripts/shot
status: En curso
assignee:
  - '@claude'
created_date: '2026-12-29T09:33:25Z'
updated_date: '2026-12-29T10:09:37Z'
field_updated_at:
  status: '2026-12-29T10:09:12.251Z'
  content: '2026-12-29T09:57:14.795Z'
  assignee: '2026-12-29T10:09:37.308Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: chore
ordinal: 2000
workflow_history:
  - at: '2026-12-29T09:33:25Z'
    status: Pendiente
  - at: '2026-12-29T10:09:12Z'
    from: Pendiente
    status: En curso
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Advertencias no bloqueantes de la revisión review-f0ced09d77ddb825.
- Un aviso pendiente no se reconcilia si luego Claude mueve la misma tarea: dice un estado que ya no es (R3-002).
- Una tarea cuyo archivo falla al leerse pierde su estado anterior y ese movimiento no se avisa (R4-002).
- Un movimiento del usuario mientras corre un comando git o backlog de Claude se toma como propio (R4-001).
- scripts/shot no declara ImageMagick; sin magick culpa a una captura en blanco (R2-002, R3-003). Los fallos no tienen test automatizado (R3-004).
- icons.ts:36 quedó el comentario del ícono de BOARD (R2-003).
<!-- SECTION:DESCRIPTION:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T09:57:14Z

---

Avisos de la revisión review-7dccedc996804d32 (aprobada): la prueba no demuestra que un agente no toque la línea 'turn' (R3-001, cards.test.tsx:81); un turno sin usage deja la línea anterior (R3-002); un origin 'host:/repo' mostraría '/repo' (R3-003).

---
<!-- COMMENTS:END -->
