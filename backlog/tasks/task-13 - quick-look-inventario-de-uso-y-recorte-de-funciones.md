---
id: TASK-13
title: 'quick-look: inventario de uso y recorte de funciones'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T09:11:48Z'
updated_date: '2026-12-29T09:24:21Z'
field_updated_at:
  status: '2026-12-29T09:24:21.319Z'
  assignee: '2026-12-29T09:23:12.837Z'
  content: '2026-12-29T09:24:21.319Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: task
ordinal: 13000
workflow_history:
  - at: '2026-12-29T09:11:48Z'
    status: En curso
  - at: '2026-12-29T09:23:12Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T09:24:21Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Antes de sumar funciones: el usuario marca cuáles usa; con eso se decide qué sacar y después si se reordena el código (statusline.tsx, 954 líneas).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 El panel sigue mostrando las demás cards y pestañas como antes
- [x] #2 (Automated test) Un board.md ya no dibuja ninguna card BOARD
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T09:23:12Z

---

Inventario: el usuario conserva todo salvo la card de pizarra (11). Quitada con notes.tsx, su prueba y el ajuste de línea de las cards que solo ella usaba. #2: claude plugin test, 336 pasan y 0 fallan; validate pasa con advertencias. Sin captura: scripts/shot falló (ver TASK-11) y la card nunca aparecía en esta máquina. Sin commit ni release.

---

created: 2026-12-29T09:24:21Z

---

Aceptada por el usuario (TASK-13 cumple). Versión 0.7.6.

---
<!-- COMMENTS:END -->
