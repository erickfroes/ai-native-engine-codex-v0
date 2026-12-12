# Prova Codex-first de autoria repetivel v1

Segundo brief, independente da [prova top-down anterior](V2_CODEX_PREFAB_AUTHORING_PROOF.md): "Num corredor curto, o jogador em `(0,0)` tenta andar 1 px a direita. Um portao reutilizavel em `(8,0)` fecha a passagem; uma segunda cena abre o mesmo portao sem mover o jogador nem o obstaculo." Este pedido foi executado com a skill local [`author-prefab-gameplay`](../.agents/skills/author-prefab-gameplay/SKILL.md). Ela orienta a composicao de cena/prefab e mecanica existente; `close-engine-slice` orienta os gates finais. Nenhum system, schema ou contrato novo foi criado.

## Artefatos e comportamento

`scenes/codex-authoring-repeat/prefabs/corridor-gate.prefab.json` concentra `transform (8,0)`, `visual.sprite` e `collision.bounds` de 8x8 com `solid:true`. `closed.scene.json` instancia o portao sem override. `open.scene.json` usa o **mesmo** prefab e troca apenas o componente `collision.bounds` por `width:8`, `height:8`, `solid:false`; o merge de prefab substitui o componente inteiro por `kind`, nao apenas o campo `solid`. As duas cenas deixam `player.hero` em `(0,0)` com bounds 8x8. O intent local e o mesmo para ambas.

As cenas sao carregadas por path para resolver o prefab. `validate_prefab`, `validate_scene`, `validate_scene_strict`, `inspect_prefab_usage_v2` e `inspect_movement_blocking` passaram via servidor MCP stdio; o [teste focal](../engine/runtime/test/codex-prefab-authoring-repeat.integration.test.mjs) compara os reports com CLI. `PrefabUsageReport v2` rastreia os tres componentes do portao ao prefab na cena fechada; na aberta, `collision.bounds` vem da entidade e aparece em `overriddenComponents`/`overrides`.

`MovementBlockingReport v1` parte de `(0,0)` e tenta `(1,0)`: fechado termina em `(0,0)` bloqueado por `gate.corridor`; aberto termina em `(1,0)` sem bloqueador. O loop com `--movement-blocking --trace` registra delta `0` e `1` de `input.keyboard`, respectivamente. O loop nao persiste posicao da entidade no estado canonico. O teste confirma que os documentos diferem so pelo nome e override completo; seu controle negativo remove o override de uma copia temporaria da cena aberta, carrega-a por path e ve a regra herdada `solid:true` voltar a bloquear. A Browser Demo foi gerada e seus metadados de blocking foram inspecionados, mas isto nao prova interacao em navegador real.

## Reproduzir

Na raiz do repositorio:

```bash
node engine/runtime/src/cli.mjs validate-prefab scenes/codex-authoring-repeat/prefabs/corridor-gate.prefab.json --json
node engine/runtime/src/cli.mjs validate-scene-strict scenes/codex-authoring-repeat/closed.scene.json --json
node engine/runtime/src/cli.mjs validate-scene-strict scenes/codex-authoring-repeat/open.scene.json --json
node engine/runtime/src/cli.mjs inspect-prefab-usage-v2 scenes/codex-authoring-repeat/open.scene.json --json
node engine/runtime/src/cli.mjs inspect-movement-blocking scenes/codex-authoring-repeat/closed.scene.json --input-intent scenes/codex-authoring-repeat/input/move-right.intent.json --json
node engine/runtime/src/cli.mjs inspect-movement-blocking scenes/codex-authoring-repeat/open.scene.json --input-intent scenes/codex-authoring-repeat/input/move-right.intent.json --json
node engine/runtime/src/cli.mjs run-loop scenes/codex-authoring-repeat/open.scene.json --ticks 1 --movement-blocking --input-intent scenes/codex-authoring-repeat/input/move-right.intent.json --trace --json
node --test engine/runtime/test/codex-prefab-authoring-repeat.integration.test.mjs
```

`skill-creator/scripts/quick_validate.py` aceitou a skill. Um avaliador independente, que recebeu apenas este brief e o catalogo de descricoes, selecionou `author-prefab-gameplay` e descartou `create-gameplay-system` (novo system), `harden-engine-contracts` (defeito de validador) e `build-v2-game-slice` (jogo integrado maior). Ele identificou o risco do merge por `kind`, a necessidade de path e a geometria de colisao antes de ver a fixture/teste. Isso verifica selecao e roteiro; os reports e o loop verificam o comportamento.

Gates locais: teste focado 2/2, `npm run smoke` com 961/961 testes e tutorial valido, `npm run validate:scenes` 13/13, `quick_validate.py` aceito. As duas cenas novas entram na validacao geral. Nao houve alteracao de runtime, schema ou H09.

Esta prova permanece no fluxo Scene Document/Prefab v1. O pack/sessao H09 nao consome estas cenas arbitrarias. Nao ha autoria por tool MCP de escrita ou editor-lite; a verificacao interativa em browser nao ocorreu naquele checkpoint. Esses itens nao sao implicados pelo criterio de autoria. H07 hospedado aguarda push/PR. Os criterios de jogo integrado e matriz de producao da Meta 4 continuam separados.

Com a prova anterior e esta segunda composicao independente, o criterio **Codex gera cenas/prefabs/mecanicas usando skills e MCP** tem evidencia suficiente para fechamento no escopo declarativo do roadmap: duas cenas/prefabs autorados, skill de autoria selecionada independentemente, mecanismo alterado por override e efeito observado em MCP/CLI/loop. Isso nao declara capacidade de gerar um novo system, nem fecha os demais criterios da Meta 4.

## Verificacao posterior em navegador real (2026-10-13)

`npm run smoke:authoring:browser` exercitou as duas cenas no Chrome 154.0.8037.98/Node 24.15/Windows x64. Com o mesmo ArrowRight e blocking, closed ficou em `(0,0)` e open foi a `(4,0)` no HTML da CLI; a API publica com `stepPx:1` confirmou exatamente `(0,0)`/`(1,0)` do brief. O controle CLI sem blocking moveu closed a `(4,0)`. Canvas/fallback, reset, foco, pausa/resume e KeyD passaram, sem erro ou request externo. [Evidencias, custo e limites](V2_AUTHORING_BROWSER_VERIFICATION.md) distinguem essa execucao real do HTML/metadados gerados na prova original. Sem alteracao de runtime, prefab, cenas ou baselines; criterios 1/3 da Meta 4 e H07 hospedado continuam abertos.
