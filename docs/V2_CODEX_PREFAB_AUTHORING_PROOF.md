# Prova Codex-first de autoria: prefab e bloqueio existente

Esta prova usa uma fixture independente do jogo H09 em `scenes/codex-authoring-proof/`. Codex extraiu os componentes de `player.hero` do template top-down para `prefabs/player-actor.prefab.json` e deixou a entidade da cena com `id`, `name` e `entity.prefab`. Os intents de direita e baixo sao locais a fixture. Nao foi criado sistema, schema ou formato novo: a mecanica e `Movement Blocking v1`, opt-in sobre `collision.bounds` e tiles solidos.

O workflow seguiu `AGENTS.md` e a skill local [`close-engine-slice`](../.agents/skills/close-engine-slice/SKILL.md) para gates e continuidade. As tools MCP exercitadas foram `validate_scene` antes da edicao, e depois `validate_prefab`, `validate_scene_strict`, `inspect_prefab_usage_v2` e `inspect_movement_blocking`. O teste focado executa o servidor MCP stdio, compara os reports com a CLI e inspeciona o resultado do runtime.

## Reproduzir

Na raiz do repositorio:

```bash
node engine/runtime/src/cli.mjs validate-prefab scenes/codex-authoring-proof/prefabs/player-actor.prefab.json --json
node engine/runtime/src/cli.mjs validate-scene-strict scenes/codex-authoring-proof/proof.scene.json --json
node engine/runtime/src/cli.mjs inspect-prefab-usage-v2 scenes/codex-authoring-proof/proof.scene.json --json
node engine/runtime/src/cli.mjs inspect-movement-blocking scenes/codex-authoring-proof/proof.scene.json --input-intent scenes/codex-authoring-proof/input/move-right.intent.json --json
node engine/runtime/src/cli.mjs inspect-movement-blocking scenes/codex-authoring-proof/proof.scene.json --input-intent scenes/codex-authoring-proof/input/move-down.intent.json --json
node engine/runtime/src/cli.mjs run-loop scenes/codex-authoring-proof/proof.scene.json --ticks 1 --movement-blocking --input-intent scenes/codex-authoring-proof/input/move-right.intent.json --trace --json
node engine/runtime/src/cli.mjs render-browser-demo scenes/codex-authoring-proof/proof.scene.json --movement-blocking --gameplay-hud --out tmp/codex-authoring-proof.html --json
node --test engine/runtime/test/codex-prefab-authoring-proof.integration.test.mjs
```

`validate_prefab` retorna `ok: true`; a validacao estrita retorna `valid: true` sem issues. `PrefabUsageReport v2` aponta `player.hero` e os componentes `transform`, `visual.sprite` e `collision.bounds` com origem `prefab`, sem overrides. O intent direito tenta `(5,8)` a partir de `(4,8)`, termina em `(4,8)` e identifica `map.room.tile.2.3`; o intent para baixo termina em `(4,9)` sem bloqueio. Com blocking, o trace de `run-loop` registra delta `0` para `input.keyboard`; sem a opcao, registra `1`. O loop nao persiste a posicao da entidade no estado canonico: o report de blocking e a superficie Browser Demo tratam posicao, cada um em seu contrato.

O renderer gera HTML da Browser Playable Demo com `--movement-blocking --gameplay-hud`. O teste confirma que a cena foi carregada por path, o jogador do prefab tem drawCall, `controllableEntityId` e `controllableBounds`, o passo browser e 4 px e o tile bloqueador integra o sideband. A mesma geometria bloqueia o passo de 1 px do intent e o de 4 px do browser. Esta verificacao cobre a geracao e os dados entregues ao browser; **a interacao em navegador real nao foi verificada neste slice** porque a politica da superficie de navegador desta sessao rejeitou a abertura do arquivo local `file://` (protocolos permitidos: `http:` e `https:`). Nao se infere resultado interativo a partir do HTML.

O teste negativo usa um prefab ausente: `validate-scene-strict` falha e `render-browser-demo` encerra com erro antes de devolver HTML parcial. Tambem comprova que omitir `--movement-blocking` deixa o loop livre. `npm run validate:scenes` inclui a fixture publica de forma automatica.

Gates locais desta prova: teste focado 2/2, `npm test` 959/959, `npm run validate:scenes` 11/11 e `npm run smoke` verde (tutorial valido e 959/959). `git diff --check` nao apontou erro de whitespace. A geracao de HTML nao equivale a um smoke interativo.

## Fronteira com H09 e Meta 4

O pack/session grid de Lantern Trail H09 aceita as suas cenas proprias e nao consome esta fixture arbitraria, `entity.prefab` ou `MovementBlockingReport v1`. Esta prova confirma composicao Codex-first de **uma** cena/prefab com mecanica existente no fluxo V1; nao demonstra mecanica nova, autoria MCP por operacao de escrita, jogo V2 generico ou browser interativo nesta sessao. Neste checkpoint, o segundo criterio de saida da Meta 4 ganhou evidencia, mas ainda estava aberto; a [prova repetivel posterior](V2_REPEATABLE_AUTHORING_PROOF.md) o fechou no escopo declarativo. H07 hospedado continua pendente ate push/PR.
