# 🧠 Org Brain

Segundo cerebro para las organizaciones y proyectos en los que trabajas: **personas** (equipo, BU, expertise, qué preguntarles), **proyectos** (localizables por etiquetas), **conceptos** de negocio ("membresía 354 → Membresía premium") y cualquier otra colección que inventes. Sin esquemas fijos.

- **Web** moderna (Next.js) con búsqueda ⌘K, editor con propiedades libres, `[[enlaces]]`, grafo y glosario.
- **MCP** para consultar y escribir desde Claude Code.
- **Local**: un único archivo SQLite (`~/.org-brain/brain.db`) compartido por la web y el MCP. Búsqueda híbrida texto + semántica con un modelo de embeddings local (sin API keys).

## Requisitos

Node ≥ 24 (usa `node:sqlite` y ejecuta TypeScript nativamente) y pnpm.

```bash
pnpm install
```

## Uso

```bash
pnpm dev          # web en http://localhost:4321
```

```bash
pnpm seed         # opcional: crea el workspace de ejemplo "Demo Retail"
```

```bash
pnpm test         # tests del núcleo
```

La primera búsqueda semántica descarga el modelo `Xenova/multilingual-e5-small` (~120 MB, una sola vez).

### Conectar con Claude Code

Desde la raíz del repo:

```bash
claude mcp add org-brain -s user -- node "$(pwd)/apps/mcp/src/index.ts"
```

Luego, en cualquier sesión de Claude Code: *"¿quién sabe de pagos en Acme?"*, *"¿qué es la membresía 354?"*, *"guarda que Ana es la owner de Checkout v2"*.

Tools: `search`, `define`, `who_knows`, `get_entry`, `list_entries`, `list_collections`, `list_tags`, `get_graph`, `create_entry`, `update_entry`, `link_entries`, `delete_entry`, `list_workspaces`, `create_workspace`, `set_default_workspace`, `create_collection`.

### Skill `/brain-save`

`skills/brain-save` resume la conversación actual y guarda lo aprendido en Org Brain (crea o actualiza entradas, enlaces y una nota de sesión). Acepta instrucciones opcionales:

```text
/brain-save
/brain-save workspace Acme, solo personas y decisiones
```

Instalarla a nivel de usuario (enlace simbólico, así se actualiza con el repo):

```bash
ln -sfn "$(pwd)/skills/brain-save" ~/.claude/skills/brain-save
```

## Modelo

| Concepto | Qué es |
|---|---|
| Workspace | Una organización / cliente. Todo vive dentro de uno. |
| Colección | Grupo libre (Personas, Proyectos, Conceptos, Sistemas, Siglas…). Puede sugerir campos, nunca los exige. |
| Entrada | Título, alias, etiquetas jerárquicas (`area/pagos`), propiedades clave→valor libres y notas markdown. |
| Relación | Enlace dirigido con etiqueta (`trabaja_en`, `owner_de`…). `[[Título]]` en las notas crea enlaces automáticamente. |

## Configuración (variables de entorno)

| Variable | Por defecto | |
|---|---|---|
| `ORG_BRAIN_DB` | `~/.org-brain/brain.db` | Ruta de la base de datos |
| `ORG_BRAIN_WORKSPACE` | — | Workspace por defecto para el MCP |
| `ORG_BRAIN_EMBEDDINGS` | `on` | `off` desactiva la búsqueda semántica |
| `ORG_BRAIN_EMBED_MODEL` | `Xenova/multilingual-e5-small` | Modelo de embeddings |
| `ORG_BRAIN_MIN_SIM` | `0.825` | Umbral de similitud semántica |

`pnpm reindex` regenera los embeddings (p.ej. tras cambiar de modelo). Para hacer backup basta con copiar `brain.db`.

## Estructura

```
packages/core   SQLite (node:sqlite + FTS5), servicios, búsqueda híbrida, embeddings
apps/mcp        servidor MCP stdio
apps/web        Next.js 16 + Tailwind v4
```
