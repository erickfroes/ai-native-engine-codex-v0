# SceneStrictValidationReport v1

H04A oferece validacao estrita opt-in por path. Runtime `buildSceneStrictValidationReportV1(path)`, CLI `validate-scene-strict <path> [--json]` e MCP `validate_scene_strict({ path })` retornam o mesmo report. CLI usa exit 0/1 e MCP `isError: false/true` conforme `valid`.

Schema formal: `docs/schemas/scene-strict-validation-report-v1.schema.json`.

```json
{
  "sceneStrictValidationReportVersion": 1,
  "scene": "/absolute/path/to/scene.scene.json",
  "valid": true,
  "errors": [],
  "warnings": [],
  "systems": [
    { "name": "core.loop", "known": true, "delta": 1, "deterministic": true }
  ]
}
```

`scene` e o path absoluto resolvido. Issues possuem `code`, `path` e `message`; erros de system desconhecido tambem possuem `system`. `systems` usa os mesmos metadados do preflight V1: system conhecido tem `delta` e `deterministic`, desconhecido nao tem esses campos.

## Ordem e codigos

1. Leitura/JSON: `SCENE_FILE_NOT_FOUND`, `SCENE_FILE_READ_ERROR` ou `SCENE_JSON_MALFORMED`, com path `$`. A etapa para nesse ponto.
2. Shape: `SCENE_SCHEMA_INVALID` para cada erro de `schemas/scene.schema.json`. A etapa para se houver erro, evitando executar invariantes sobre uma estrutura inadequada.
3. Systems: os codigos V1 `SCENE_SYSTEMS_MISSING`, `SCENE_SYSTEMS_EMPTY`, `SCENE_SYSTEM_NAME_INVALID` e `SCENE_SYSTEM_UNKNOWN` sao reutilizados. O schema de consumo permite `systems` ausente; esta etapa o exige como preflight do loop.
4. Invariantes de entidade/componente: `SCENE_INVARIANT_INVALID`; warnings usam `SCENE_INVARIANT_WARNING`. Referencias `prefab` inseguras detectadas nos invariantes recebem `SCENE_PREFAB_INVALID`.
5. Se os invariantes originais nao tiverem erros, resolve prefabs com a mesma rotina do runtime. Erros de resolucao recebem `SCENE_PREFAB_INVALID`; invariantes da cena resolvida tambem sao verificados.

Erros de systems nao interrompem a verificacao de invariantes e prefab quando o shape da cena e valido. A ordem dos issues e a ordem de cada etapa. Warnings nao tornam `valid` falso.

`validate-scene` e `validate_scene` continuam expondo somente `SceneValidationReport v1`, o preflight minimo. `validateSceneFile` e seus consumidores continuam com o retorno interno anterior; o novo report nao altera render, loop, export ou savegame. H04B passou a validar argumentos MCP pelo `inputSchema`, sem alterar o report de dominio.
