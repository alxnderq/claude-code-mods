---
id: TASK-10
title: 'marketplace: capturas automáticas de una sesión real como evidencia de prueba'
status: Hecho
assignee:
  - '@alexander'
created_date: '2026-12-29T07:40:27Z'
updated_date: '2026-12-29T10:01:09Z'
field_updated_at:
  status: '2026-12-29T07:41:37.191Z'
  assignee: '2026-12-29T07:41:37.191Z'
  content: '2026-12-29T10:01:09.685Z'
labels:
  - marketplace
dependencies: []
references:
  - scripts/shot
priority: medium
type: spike
ordinal: 10000
workflow_history:
  - at: '2026-12-29T07:40:27Z'
    status: En curso
  - at: '2026-12-29T07:41:37Z'
    from: En curso
    status: Hecho
    checked: {ac: [1]}
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Prueba de concepto con kitty + grim sobre TASK-9: proyecto de prueba con backlog, sesión de scripts/dev y captura PNG que el usuario revisa.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 La captura de TASK-9 muestra el panel como lo ves en tu terminal y te sirve para aprobar sin abrir nada
<!-- AC:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T07:40:46Z

---

PoC en el scratchpad (shot.sh): kitty con letra 7 para que entre el panel, control remoto para esperar el render y grim sobre la ventana. La ventana se ve unos segundos; si queda tapada o en otro workspace, grim capturaría otra cosa. Falta: pasarlo a scripts/, preparar escenarios y la regla en AGENTS.md.

---

created: 2026-12-29T07:41:37Z

---

Aceptado por el usuario («Pasa, y que sea regla»). Commit 1764e20. Probado: scripts/shot sobre el proyecto de prueba capturó con «Pendiente 5».

---

created: 2026-12-29T10:01:09Z

---

Historial reescrito antes del primer push: el commit 1764e20 ahora es 5344c89.

---
<!-- COMMENTS:END -->
