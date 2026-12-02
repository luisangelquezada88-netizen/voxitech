# Diccionario de datos del tablero (v2)

Todos los archivos están en `web/public/data/` y se generan con
`python -m voxitech.cli.corpus export`. El manifiesto incluye SHA-256 y tamaño de
cada archivo.

## manifest.json

| Campo | Tipo | Descripción |
|---|---|---|
| `schema_version` | string | Versión del contrato JSON |
| `generated_at` | ISO-8601 | Fecha de exportación |
| `project` | string | ID del proyecto |
| `cutoff` | date | Fecha de corte |
| `source` | string | Fuente declarada |
| `method` | object | Diccionario, vista, segmentación, co-ocurrencia, Sankey |
| `counts` | object | Conteos globales (documentos, unidades, palabras, menciones, temas) |
| `files` | object | `bytes` y `sha256` por archivo |
| `warnings` | array | Advertencias de lectura |

## corpus.json

```
project   { id, name_es, name_en, description_es, description_en, cutoff, source }
themes[]  { id, label_es, label_en, family, family_label_es, family_label_en,
            mentions_total, mentions_unique, units, documents, density }
families[]{ id, label_es, label_en, themes[] }
types[]   { id, label_es, label_en, documents, words }
documents[]{ id, url, title, date, month, type, type_group, stratum,
             attribution, speaker, speaker_role, words, language, flags[],
             duplicate, eligible }
```

## units.json

```
themes[]  ids de tema en el orden de los bits
units[]   [document_index, words, theme_bitmask]
```

- `document_index` apunta a `corpus.documents`.
- `theme_bitmask` codifica los temas presentes en la unidad (bit `i` = tema `themes[i]`).
- El cliente expande el bitmask a la lista de temas para recalcular el grafo al
  filtrar por tipo de documento. No se publican textos de unidades.

## graph.json

```
nodes[] { id, label_es, label_en, family, units, mentions }
edges[] { source, target, weight, npmi }
meta    { unit, weight, default_threshold, recommended_threshold, max_weight, units }
```

- `weight`: número de unidades donde ambos temas están presentes.
- `npmi`: normalización por frecuencia; puede ser negativo.
- `recommended_threshold`: percentil 75 de los pesos; el sitio lo usa como
  umbral inicial para evitar una maraña de aristas.

## sankey.json

```
nodes[] { id, label_es, label_en, kind: "type" | "theme" }
links[] { source, target, value }
```

`value` es la suma de frecuencias de los términos del tema en ese tipo de
documento. La dirección es jerárquica (tipo → tema), no temporal.

## terms.json

```
terms[] { lemma, display, frequency, units, documents, themes[], by_type{} }
stoplist[]
```

- `frequency`: ocurrencias únicas por unidad y lema (evita el doble conteo entre
  temas).
- `by_type`: frecuencia por grupo de documento, usada por el filtro de la nube.

## timeline.json

```
months[] { month, themes{ theme: frequency } }
```

## Reglas de privacidad

- No se publica texto completo.
- No se publican datos personales.
- Los documentos enlazan a la fuente original.
- Las citas, si se añaden, serán breves y atribuidas.
