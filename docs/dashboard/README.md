# VoxiTech dashboard (corpus v2)

Estado: **publicado** en
[luisangelquezada88-netizen.github.io/voxitech](https://luisangelquezada88-netizen.github.io/voxitech/)
(2026-12-02). El corpus v2 y el sitio se actualizan con los comandos de este
documento.

Este directorio documenta el tablero estático que consume el corpus v2. La Fase 1
(`data/processed`, `notebooks/`, `outputs/`) permanece intacta: el pipeline v2 es
aditivo y escribe en `data/projects/trump_gender_2025_2026_v2/`.

## Qué hay

| Pieza | Ruta | Estado |
|---|---|---|
| Pipeline batch | `src/voxitech/batch/` | discovery, fetch, parse, build, export |
| CLI | `python -m voxitech.cli.corpus` | `discover`, `fetch`, `parse`, `build`, `export`, `status` |
| Configuración v2 | `config/projects/trump_gender_2025_2026_v2.yaml` | etiquetas ES/EN, familias, exclusiones, tipos |
| Datos derivados | `data/projects/trump_gender_2025_2026_v2/` | Parquet + SQLite + raw local (no versionado) |
| Contrato del sitio | `web/public/data/*.json` | agregados versionables |
| Sitio | `web/` | Vite + TypeScript + D3, ES/EN |
| Workflows | `.github/workflows/` | Pages y refresco manual del corpus |

## Flujo

```
sitemaps whitehouse.gov
        │  discover (solo metadatos)
        ▼
registry.sqlite  ── fetch (1 rps, robots.txt) ──► raw/*.html + sidecar
        │
        ▼
parse (texto principal, fecha, tipo, atribución)
        │
        ▼
build (unidades por oraciones, matching, co-ocurrencia, agregados)
        │
        ▼
export (JSON) ──► web/public/data ──► Vite build ──► GitHub Pages
```

## Comandos

```bash
# 1. Descubrir URLs (2.359 en el corte 2026-11-30)
python -m voxitech.cli.corpus discover

# 2. Descargar (reanudable; 1–2 rps)
python -m voxitech.cli.corpus fetch --rps 1.0

# 3. Parsear
python -m voxitech.cli.corpus parse

# 4. Construir tablas
python -m voxitech.cli.corpus build

# 5. Exportar JSON del sitio
python -m voxitech.cli.corpus export

# 6. Ver estado
python -m voxitech.cli.corpus status
```

## Decisiones metodológicas v2

- **Universo:** todos los documentos textuales de los sitemaps de
  `whitehouse.gov` entre 2025-01-20 y 2026-11-30, no una selección por tema.
- **Estratos:** `spoken_remarks_text`, `institutional_text`, `research` y
  `video_only` (este último no se analiza).
- **Unidad:** 120–220 palabras por oraciones completas. No se corta una oración
  salvo que supere el máximo.
- **Diccionario:** v1.1.0, 13 temas. La vista del tablero aplica límites de
  palabra, excluye `order` (fórmula de “Executive Order”) y los términos
  genéricos de identidad nacional (`American`, `America`, `national`, `nation`),
  agrupa variantes superficiales y retira vocabulario de plantilla.
- **Co-ocurrencia:** dos temas están conectados si aparecen en la misma unidad.
  Se conserva el conteo bruto y se calcula NPMI.
- **Sankey:** tipo de documento → tema, por volumen de menciones. **No** es una
  dirección temporal ni causal.
- **Nube:** términos del diccionario, no todas las palabras del corpus. El
  ranking es la lectura precisa.
- **Temas no excluyentes:** un término puede pertenecer a más de un tema. Los
  totales temáticos no son ocurrencias únicas; el tablero lo advierte.

## Límites

- Frecuencia léxica ≠ intención, postura o ideología.
- Censo de documentos textuales oficiales, no de toda la comunicación política.
- La mayoría de los discursos orales de la Casa Blanca son video sin
  transcripción; no se transcriben automáticamente.
- La extracción automática puede contener errores de parsing; los flags de
  calidad y los enlaces originales permiten auditarlos.
- El sitio publica agregados y metadatos; no reproduce el texto completo.
- Código MIT. Textos y marcas pertenecen a sus fuentes.

## Despliegue

- URL pública: **https://luisangelquezada88-netizen.github.io/voxitech/**
- GitHub Pages sirve `web/dist` (base `/voxitech/`) desde el workflow
  `.github/workflows/pages.yml`.
- Para actualizar datos: `build` → `export` → commit de `web/public/data` →
  push a `master`. El workflow reconstruye y publica.
- El workflow semanal `.github/workflows/corpus-weekly.yml` está en modo manual;
  el `schedule` está comentado para no generar commits automáticos sin revisión.
- Verificación posterior al despliegue: `QA_URL=https://... node web/scripts/qa.mjs`.

## Pruebas

```bash
# Python
pytest -q

# Sitio
cd web
npm run check
npm run build
node scripts/qa.mjs   # requiere Chrome/Edge y un preview en :4173
```

Limitación local: `npx biome check` falla en este equipo con
`spawnSync ... UNKNOWN` (binario de Biome bloqueado). `tsc --noEmit` y
`vite build` sí pasan.
