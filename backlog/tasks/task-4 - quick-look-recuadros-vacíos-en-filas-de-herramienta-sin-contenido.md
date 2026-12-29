---
id: TASK-4
title: 'quick-look: recuadros vacíos en filas de herramienta sin contenido'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T05:45:13Z'
updated_date: '2026-12-29T05:56:50Z'
field_updated_at:
  status: '2026-12-29T05:56:50.234Z'
  assignee: '2026-12-29T05:55:47.286Z'
  content: '2026-12-29T05:56:50.234Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: bug
ordinal: 4000
workflow_history:
  - at: '2026-12-29T05:45:13Z'
    status: En curso
  - at: '2026-12-29T05:48:30Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T05:51:45Z'
    from: Por probar
    status: En curso
  - at: '2026-12-29T05:54:52Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T05:55:23Z'
    from: Por probar
    status: En curso
  - at: '2026-12-29T05:55:47Z'
    from: En curso
    status: Por probar
  - at: '2026-12-29T05:56:50Z'
    from: Por probar
    status: Hecho
    checked: {ac: [1, 2, 3]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Al envolver cada fila ToolUse en un bloque, las que Claude Code no dibuja quedan como recuadros vacíos (visto con ListAgents/ToolSearch antes de SendMessage). ![captura](/assets/task-empty-tool-blocks.png)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 En una sesión con el arreglo, llamar a ListAgents, ToolSearch y SendMessage no deja recuadros vacíos
- [x] #2 El resultado de SendMessage se ve en su bloque, separado de lo anterior
- [x] #3 (Automated test) Las demás filas de herramientas conservan su bloque y ctrl+o las muestra todas
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Arreglo en plugins/quick-look/hooks/opencode.tsx (commit ec6eae7, versión 0.7.1): las filas que Claude Code no dibuja ya no se envuelven. Verificado en una sesión sin quick-look con 2.1.358. Solo cubre ListAgents, ToolSearch y SendMessage; si aparece otra herramienta sin fila, se agrega a la lista.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T05:48:30Z

---

RED y luego GREEN en tests/tone.test.tsx; claude plugin test: 330 pasan, 0 fallan; claude plugin validate: pasa con advertencias.

---

created: 2026-12-29T05:49:34Z

---

Commit del arreglo: ec6eae7. Versión 0.7.1.

---

created: 2026-12-29T05:51:45Z

---

Prueba del usuario: con 0.7.1 cargada por /reload-plugins los recuadros vacíos siguen.

---

created: 2026-12-29T05:54:52Z

---

Segundo arreglo (fila ToolGroup vacía, sin commit): 331 tests pasan. Captura del usuario tras /reload-plugins, sin recuadros vacíos: ![arreglado](/assets/task-4-fixed.png)

---

created: 2026-12-29T05:55:23Z

---

Prueba del usuario: al bloque del resultado de SendMessage le falta el padding superior: ![sin padding](/assets/task-4-padding.png)

---

created: 2026-12-29T05:55:47Z

---

Padding superior agregado al resultado de SendMessage; 331 tests pasan. Sin commit.

---

created: 2026-12-29T05:56:50Z

---

Aceptada por el usuario el 2026-12-29. Commit 5a48821. ![aceptado](/assets/task-4-accepted.png)

---
<!-- COMMENTS:END -->
