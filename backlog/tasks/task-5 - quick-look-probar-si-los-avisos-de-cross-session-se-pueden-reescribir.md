---
id: TASK-5
title: 'quick-look: probar si los avisos de cross-session se pueden reescribir'
status: Hecho
assignee:
  - '@claude'
created_date: '2026-12-29T05:58:15Z'
updated_date: '2026-12-29T06:01:30Z'
field_updated_at:
  content: '2026-12-29T06:01:30.980Z'
  status: '2026-12-29T06:01:30.980Z'
labels:
  - quick-look
dependencies: []
priority: medium
type: spike
ordinal: 5000
workflow_history:
  - at: '2026-12-29T05:58:15Z'
    status: En curso
  - at: '2026-12-29T06:01:30Z'
    from: En curso
    status: Hecho
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Prueba con un mod descartable (notice-probe en dev-mods) sobre session.append puerta notice. ![captura](/assets/task-cross-session-notices.png)
<!-- SECTION:DESCRIPTION:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T05:58:39Z

---

Lado receptor: avisos Held/Released y la fila Message from (esta es UserMessage, se puede redibujar). ![receptor](/assets/task-5-received.png)

---

created: 2026-12-29T06:00:58Z

---

Resultado: session.append puerta notice SÍ reescribe el aviso (guardado como «⏸ Retenido por …: aprobalo en esa sesión.», 2026-12-29 06:00Z). El aviso que recibe Claude sigue completo. Falta ver en pantalla y decidir si pasa a quick-look.

---

created: 2026-12-29T06:01:30Z

---

El usuario decidió pasarlo a quick-look.

---
<!-- COMMENTS:END -->
