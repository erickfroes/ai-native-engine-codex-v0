# Guia Codex-first para adaptar o Lantern Trail

Este guia produz uma variante pequena do jogo H09 sem alterar a fixture original. Na raiz do repositorio, copie **todo** o diretorio:

```powershell
Copy-Item -LiteralPath scenes/v2-mini -Destination scenes/lantern-long-grove -Recurse
```

Trabalhe na copia; o pack original e sua [matriz de regressao](V2_REGRESSION_MATRIX.md) continuam como baseline. O contrato do formato e dos limites esta em [V2_INTEGRATED_GAME_H09.md](V2_INTEGRATED_GAME_H09.md).

## Adapte a copia

O exemplo verificavel abaixo alonga a segunda cena em uma celula. Edite estes arquivos da copia:

| Arquivo | Mudanca | Motivo |
| --- | --- | --- |
| `v2-mini.game-pack.json` | `id: "lantern-trail-long-grove"`, `title: "Lantern Trail: Long Grove"`, `scenes[1].goal: {"x":3,"y":1}` | Identidade de save distinta e novo objetivo operacional. |
| `grove.scene.json` | `metadata.name: "v2-mini-long-grove"`; componente `transform` da entidade `goal.lantern` com `fields.x: 96` | O marcador visual acompanha a celula 3 no grid de 32 px. |
| `complete.actions.json` | Acrescente ao fim `{"type":"move","dx":1,"dy":0}` | O roteiro passa a ter `start` e seis movimentos para concluir. |
| `assets/hero.asset-manifest.json` | Opcional: troque `assets[0].src` para `player-remix.png` e copie/renomeie o PNG no mesmo diretorio | Demonstra a troca de arquivo sem mudar o ID `player.sprite` usado pelas cenas. |

Mantenha as duas cenas, `entrySceneId: "trail"`, a saida de `trail` para `grove`, spawn e objetivo dentro do grid 5x3, viewport 160x96 e paths relativos contidos na pasta do pack. As duas cenas precisam passar na validacao estrita. O sprite `player.hero` deve manter uma referencia de asset existente e compativel com o manifesto. Alterar apenas `title` nao troca todos os textos de narrativa/status do HTML H09, que ainda incluem “Lantern Trail”; trate a variante como adaptacao do exemplo, nao como rebranding completo.

Mantenha `exit`/`goal` do pack alinhados aos transforms de `gate.grove`/`goal.lantern`. O loader H09 rejeita marcador ausente, transform invalido, coordenadas divergentes ou `camera.viewport` fora da origem antes de executar/exportar. A [auditoria da Meta 4](V2_META4_EXIT_AUDIT.md) registra o defeito que motivou essa validacao.

## Valide e execute

Execute na raiz do repositorio. Os paths de saida abaixo permanecem dentro dele para funcionar tanto no CLI quanto no MCP:

```powershell
node engine/runtime/src/cli.mjs validate-scene-strict scenes/lantern-long-grove/trail.scene.json --json
node engine/runtime/src/cli.mjs validate-scene-strict scenes/lantern-long-grove/grove.scene.json --json
node engine/runtime/src/cli.mjs validate-asset-manifest scenes/lantern-long-grove/assets/hero.asset-manifest.json --json
node engine/runtime/src/cli.mjs run-v2-game scenes/lantern-long-grove/v2-mini.game-pack.json --actions scenes/lantern-long-grove/complete.actions.json --save-out tmp/long-grove-save --json
node engine/runtime/src/cli.mjs export-v2-game scenes/lantern-long-grove/v2-mini.game-pack.json --out tmp/long-grove.html --json
npm run smoke:h09:browser -- --pack scenes/lantern-long-grove/v2-mini.game-pack.json
```

Os dois reports estritos devem indicar `valid: true`; o manifesto deve indicar `ok: true`. O fluxo deve terminar em `phase: "complete"`, `sceneId: "grove"`, `position: {"x":3,"y":1}`, `moves: 6` e `transitions: 1`. Com `--save-out`, o CLI grava Savegame v1 canonico com checksum e confirma imediatamente que o estado restaurado coincide com o final. O CLI nao oferece um comando de retomada da sessao. O HTML exportado deve embutir os assets e rodar isolado: o smoke no Chrome percorre menu, transicao, save, reload/load e objetivo sem requests externos.

No MCP do projeto, use `validate_scene({path})` antes de editar uma cena; depois use `validate_scene_strict({path})` em cada uma e `validate_asset_manifest({path})`. Para a variante, `run_v2_game({path, actions, saveOutDir})` recebe as actions de `complete.actions.json` como array; `export_v2_game({path, outputPath})` gera o HTML. Passe paths dentro do repositorio. O [teste executavel](../engine/runtime/test/v2-game-adaptation-guide.integration.test.mjs) cria uma copia temporaria, aplica exatamente estas mudancas e compara validacao, fluxo/save e export CLI/MCP, inclusive bytes do HTML. Execute-o com:

```powershell
node --test engine/runtime/test/v2-game-adaptation-guide.integration.test.mjs
```

No navegador, Save/Load usa o payload `StateSnapshot v1` pela textarea/localStorage; nao e o envelope canonico com checksum produzido pelo CLI. Copie o JSON da textarea se precisar transportar esse estado. O ID diferente do pack impede carregar acidentalmente uma sessao do Lantern Trail original na variante.

## Gate de regressao

Rode `npm test`, `npm run validate:scenes` e `npm run smoke`. A [matriz V2](V2_REGRESSION_MATRIX.md) protege a fixture original: gameplay, reports visuais estruturais, PNG, bytes/hash do HTML, save adulterado e assets invalidos. Uma variante intencionalmente alterada tera seu proprio hash; nao atualize o baseline original para faze-la passar. O smoke de navegador aceita `--pack` para este percurso horizontal; adapte o teste se criar outro desenho de rota. A matriz ainda nao mede pixel-diff nem frame time universal. O audio H09 e cue sintetizado por Web Audio apos gesto, sem playback de arquivo.
