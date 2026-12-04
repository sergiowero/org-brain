---
name: brain-save
description: Resume la conversación actual y guarda en Org Brain todo lo aprendido (personas, proyectos, conceptos de negocio, sistemas, decisiones, relaciones). Úsala cuando el usuario pida "guarda esto en org brain", "resume y guarda lo aprendido", "/brain-save" o al cerrar una sesión con conocimiento nuevo sobre una organización. Acepta instrucciones opcionales del usuario (p.ej. workspace, foco, qué excluir).
argument-hint: "[instrucciones opcionales: workspace, foco, qué incluir/excluir]"
---

# brain-save — resumir la conversación y guardarla en Org Brain

Instrucciones del usuario (opcionales; si están vacías, usa los valores por defecto):

<user_instructions>
$ARGUMENTS
</user_instructions>

Las instrucciones del usuario **mandan** sobre los pasos por defecto de abajo (workspace, foco, qué incluir o excluir, idioma, nivel de detalle, si debe pedir confirmación o no, etc.).

## Requisitos

Necesitas las tools del MCP `org-brain` (`mcp__org-brain__*`). Si no están cargadas, búscalas con ToolSearch (`+org-brain`). Si el servidor no está disponible, dile al usuario cómo conectarlo:

```bash
claude mcp add org-brain -s user -- node "<ruta-al-repo>/apps/mcp/src/index.ts"
```

y no continúes.

## Paso 1 — Destilar el conocimiento

Relee la conversación completa y extrae solo conocimiento **duradero y reutilizable** sobre la organización/proyecto. Clasifícalo:

| Tipo | Colección | Qué capturar |
|---|---|---|
| Personas | `Personas` | rol, equipo, organizacion, experta_en, preguntar_sobre, contacto |
| Proyectos / iniciativas | `Proyectos` | estado, owner, objetivo, stack, repos, fechas |
| Términos, siglas, códigos de negocio | `Conceptos` | definición, aliases (códigos, siglas), ejemplos |
| Sistemas, servicios, herramientas | `Sistemas` (u otra existente) | qué hace, owner, dependencias, URLs |
| Decisiones, convenciones, procesos, gotchas | `Decisiones` / `Procesos` (u otra existente) | contexto, decisión, motivo, fecha |
| Relaciones | `link_entries` | trabaja_en, owner_de, depende_de, parte_de, usa, decidido_por… |

Descarta: detalles efímeros de la sesión, pasos de depuración sin conclusión, código que ya vive en el repo, secretos/credenciales/tokens (nunca los guardes) y datos personales sensibles que no sean de contacto profesional.

Escribe también un **resumen de la conversación** (3–8 viñetas: objetivo, qué se aprendió, decisiones, pendientes).

## Paso 2 — Elegir workspace

- Si el usuario indicó workspace en sus instrucciones, úsalo.
- Si no, ejecuta `list_workspaces` y usa el activo **si encaja** con la organización de la conversación. Si la conversación trata claramente de otra organización que existe, usa esa. Si no existe ninguna adecuada, pregunta antes de crear un workspace nuevo.
- Ejecuta `list_collections` para reutilizar las colecciones existentes en vez de inventar nombres nuevos.

## Paso 3 — Evitar duplicados

Para cada elemento extraído, antes de escribir:

1. `search` (o `define` para términos, `who_knows` para personas) con el título y sus aliases.
2. Si ya existe → `update_entry` con `properties` (se fusionan), `add_aliases`, `add_tags` y `append_body` para añadir lo nuevo **sin borrar** lo existente. No uses `body` (reemplaza todo) salvo que el usuario lo pida.
3. Si no existe → `create_entry` con `collection`, `title`, `aliases`, `properties`, `tags` (jerárquicas, p.ej. `area/pagos`) y `body` en markdown. Usa `[[Título]]` en el body para enlazar otras entradas.

## Paso 4 — Relaciones

Crea con `link_entries` las relaciones explícitas detectadas (persona → proyecto, proyecto → sistema, concepto → proyecto…). Usa etiquetas en snake_case.

## Paso 5 — Nota de sesión (opcional pero recomendada)

Salvo que el usuario diga lo contrario, crea una entrada en la colección `Sesiones` con:

- `title`: `YYYY-MM-DD — <tema principal>`
- `properties`: `fecha`, `tema`, `fuente: claude-code`
- `body`: el resumen del paso 1 y una lista `[[...]]` de todas las entradas creadas o actualizadas.

## Paso 6 — Informe final

Responde al usuario con:

- El resumen breve de la conversación.
- Tabla o lista de entradas **creadas** y **actualizadas** (colección, título) y relaciones añadidas.
- Lo que decidiste **no** guardar y por qué, si es relevante.
- Dudas abiertas (p.ej. datos contradictorios con lo que ya había en el brain): no sobrescribas información existente contradictoria sin preguntar; añádela como nota y señálala.

## Reglas

- Nunca uses `delete_entry` desde esta skill.
- Si hay ambigüedad importante (a qué workspace pertenece algo, si dos nombres son la misma persona), pregunta en lugar de adivinar.
- Si la conversación no contiene nada duradero que guardar, dilo y no escribas nada.
