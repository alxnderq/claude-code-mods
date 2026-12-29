---
id: TASK-4
title: 'quick-look: recuadros vacíos en filas de herramienta sin contenido'
status: Por probar
assignee:
  - '@alexander'
created_date: '2026-12-29T05:45:13Z'
updated_date: '2026-12-29T05:49:34Z'
field_updated_at:
  status: '2026-12-29T05:48:30.520Z'
  assignee: '2026-12-29T05:48:30.520Z'
  content: '2026-12-29T05:49:34.330Z'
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
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Al envolver cada fila ToolUse en un bloque, las que Claude Code no dibuja quedan como recuadros vacíos (visto con ListAgents/ToolSearch antes de SendMessage). ![captura](/assets/task-empty-tool-blocks.png)
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 En una sesión con el arreglo, llamar a ListAgents, ToolSearch y SendMessage no deja recuadros vacíos
- [ ] #2 El resultado de SendMessage se ve en su bloque, separado de lo anterior
- [ ] #3 (Automated test) Las demás filas de herramientas conservan su bloque y ctrl+o las muestra todas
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
<!-- COMMENTS:END -->
