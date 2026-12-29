---
id: TASK-14
title: >-
  quick-look: avisos de la revisión sobre el aviso de tareas movidas y
  scripts/shot
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T09:33:25Z'
updated_date: '2026-12-29T10:13:25Z'
field_updated_at:
  status: '2026-12-29T10:11:06.354Z'
  assignee: '2026-12-29T10:10:29.992Z'
  content: '2026-12-29T10:13:25.696Z'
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
  - at: '2026-12-29T10:10:29Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T10:11:06Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3]}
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 (Automated test) Un aviso pendiente no se dice si Claude vuelve a mover esa tarea, y una tarea que falló al leerse se sigue comparando
- [x] #2 (Automated test) Un turno sin usage no deja la línea turn anterior, un agente no la cambia y un origin host:/repo no muestra nada
- [x] #3 Sin ImageMagick, scripts/shot lo dice y termina; con él captura como antes
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T09:57:14Z

---

Avisos de la revisión review-7dccedc996804d32 (aprobada): la prueba no demuestra que un agente no toque la línea 'turn' (R3-001, cards.test.tsx:81); un turno sin usage deja la línea anterior (R3-002); un origin 'host:/repo' mostraría '/repo' (R3-003).

---

created: 2026-12-29T10:10:29Z

---

Rama fix/review-follow-ups, commit 096aa2b. 4 pruebas nuevas o ampliadas fallaron primero; ahora 348 pasan, 0 fallan. scripts/shot sin magick: 'no magick command: install ImageMagick', salida 1; con magick: captura, salida 0. Se sacó el comentario suelto de icons.ts.
Sin corregir: un movimiento tuyo mientras corre un comando git o backlog de Claude se sigue tomando como propio (no se puede distinguir), y los fallos de scripts/shot siguen sin test automatizado.

---

created: 2026-12-29T10:11:06Z

---

Aceptada por el usuario; versión 0.7.10.

---

created: 2026-12-29T10:13:25Z

---

La revisión review-5a34d5b9801b1c3b halló que la 0.7.10 no olvidaba las tareas borradas; corregido en 8a832a3, publicado en 0.7.11 con el visto bueno del usuario.

---
<!-- COMMENTS:END -->
