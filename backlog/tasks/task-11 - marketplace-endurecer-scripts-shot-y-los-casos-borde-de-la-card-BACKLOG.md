---
id: TASK-11
title: 'marketplace: endurecer scripts/shot y los casos borde de la card BACKLOG'
status: Pendiente
assignee: []
created_date: '2026-12-29T07:43:11Z'
updated_date: '2026-12-29T09:23:06Z'
field_updated_at:
  status: '2026-12-29T08:51:36.569Z'
  content: '2026-12-29T09:23:06.712Z'
labels:
  - marketplace
dependencies: []
references:
  - scripts/shot
priority: medium
type: chore
ordinal: 1000
workflow_history:
  - at: '2026-12-29T07:43:11Z'
    status: Pendiente
  - at: '2026-12-29T08:51:12Z'
    from: Pendiente
    status: Bloqueado
  - at: '2026-12-29T08:51:36Z'
    from: Bloqueado
    status: Pendiente
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Advertencias no bloqueantes de la revisión review-31a37092578a21dd.
- scripts/shot:29-37 captura el área de la ventana sin comprobar que esté visible: puede guardar otra cosa y salir bien (R3-001, R4-001).
- scripts/shot:15-26 descarta los errores de kitty y no nota que murió: espera 40 s y pierde la causa (R4-002).
- scripts/shot:8: explicar por qué espera PROJECT por defecto (R2-001).
- backlog.ts:66-72: sin prueba para todo en Hecho, ni para configuraciones con menos de tres columnas (R3-002; hoy se descartan antes).
<!-- SECTION:DESCRIPTION:END -->

## Comments

<!-- COMMENTS:BEGIN -->
created: 2026-12-29T09:23:06Z

---

Reproducido el 2026-12-29: con la herramienta de recorte abierta, scripts/shot guardó la pantalla en vez de su ventana y salió con éxito. La imagen se borró.

---
<!-- COMMENTS:END -->
