# Método del tablero (v2)

## 1. Universo y corte

- Fuente: sitemaps de `whitehouse.gov`.
- Ventana: `2025-01-20` a `2026-11-30`.
- Discovery: 2.359 URLs únicas en el corte (sin contar videos).
- Corpus construido: 2.359 documentos parseados; 2.258 elegibles; 10.231
  unidades; 1.803.195 palabras; 29.957 ocurrencias léxicas.
- Se incluyen documentos textuales de `releases`, `presidential-actions`,
  `fact-sheets`, `briefings-statements`, `remarks`, `research` y `news`.
- Los videos sin transcripción se inventarían pero **no** se analizan.

## 2. Calidad y elegibilidad

Un documento es analizable si:

- tiene ≥ 100 palabras;
- el idioma detectado es `en`;
- no es duplicado exacto por hash de texto;
- el parser extrajo texto principal.

Se conservan los documentos no elegibles en `documents` con `eligible: false`,
para que el denominador sea visible.

## 3. Unidades

`units` se construyen agrupando oraciones completas hasta 120–220 palabras. Una
oración solo se corta si excede 220 palabras. Esto evita que una ventana fija
parta una oración por la mitad y cambie el contexto de co-ocurrencia.

## 4. Diccionario y vista depurada

Diccionario base: `genero_familia_v1.yaml` v1.1.0, 13 temas.

La vista del tablero:

- usa límites de palabra (`\b`);
- excluye `order` del tema `nacion_orden_seguridad` porque proviene de
  “Executive Order”;
- excluye `American`, `America`, `national`, `nation` del mismo tema porque son
  referencias genéricas de identidad nacional, no necesariamente discurso de
  seguridad/orden;
- agrupa variantes superficiales (`women` → `woman`, etc.) solo para la nube;
- retira vocabulario de plantilla de la nube.

Los conteos originales del pipeline v1 no se modifican. La vista depurada se
declara en `config/projects/trump_gender_2025_2026_v2.yaml`.

## 5. Frecuencia y densidad

- `frequency`: número de coincidencias del término en la unidad.
- `density_per_1k = frequency / word_count * 1000`.
- `mentions_total`: suma de frecuencias por tema.
- `mentions_unique`: para cada unidad y lema se toma el máximo entre temas y se
  suma; evita contar dos veces el mismo término cuando pertenece a dos temas.

## 6. Co-ocurrencia

Para cada unidad se registra el conjunto de temas presentes. Para cada par:

```
weight(a,b) = # unidades donde a y b están presentes
p(a,b) = weight / N
p(a) = unidades(a) / N
NPMI(a,b) = log(p(a,b) / (p(a)·p(b))) / -log(p(a,b))
```

Si `p(a,b)=1`, NPMI = 1. Si no hay co-ocurrencia, el par no se exporta.

## 7. Sankey

`tipo de documento → tema`, con `value` = suma de frecuencias. No representa
orden temporal, causalidad ni transición. El selector “Top 8” agrupa el resto de
temas en “Otros temas”; los tipos con menos del 1% de las menciones se agrupan
en “Otros tipos”. La tabla muestra todos los enlaces originales.

## 8. Nube

Solo términos del diccionario. Tamaño proporcional a la raíz de la frecuencia.
El ranking muestra el conteo exacto y las unidades. La nube es una vista rápida,
no una medida de importancia.

## 9. Límites de interpretación

- La frecuencia léxica no mide intención, postura, ideología ni efecto.
- Los temas no son mutuamente excluyentes.
- El corpus es un censo de documentos textuales oficiales, no de toda la
  comunicación política.
- La selección de fuentes y el diccionario son decisiones humanas revisables.
- La extracción automática puede fallar; los flags y los enlaces permiten
  auditar.

## 10. Reproducibilidad

Cada ejecución de `export` escribe hashes en `manifest.json`. Para verificar una
cifra:

```bash
python -m voxitech.cli.corpus build
python -m voxitech.cli.corpus export
```

y comparar `web/public/data/manifest.json` con
`data/projects/trump_gender_2025_2026_v2/processed/build_summary.json`.
