# Browser Playable Demo v1

## Objetivo

Definir uma demo interativa minima e autocontida no browser, derivada de `RenderSnapshot v1`, usando Canvas 2D nativo e sem Node runtime no cliente.

## Runtime

- `renderBrowserPlayableDemoHtmlV1({ title, renderSnapshot, metadata })` retorna um HTML completo e autocontido para os fluxos sem assets externos; com `assetManifestPath`, o conteudo continua deterministico para os mesmos inputs e o mesmo path absoluto do manifesto, mas referencia imagens locais via `file:///...` e cai para fallback `rect` se elas nao carregarem.
- `renderSnapshot` continua sendo exatamente `RenderSnapshot v1`.
- `createBrowserPlayableDemoMetadataV1(scene, renderSnapshot, overrides?)` escolhe o rect controlavel pela ordem original das entidades da cena; se isso falhar, o HTML faz fallback deterministicamente para o primeiro rect do snapshot.
- `metadata.controllableEntityId` pode fixar o rect controlavel quando necessario.
- `metadata.stepPx` define o passo fixo por input; o default atual e `4`.
- `metadata.movementBlocking` e um envelope interno opcional do HTML, gerado apenas quando o fluxo opt-in pede blocking local.
- `metadata.gameplayHud` e um envelope interno opcional do HTML, gerado apenas quando o fluxo opt-in pede HUD Lite local.
- `metadata.playableSaveLoad` e um envelope interno opcional do HTML, gerado apenas quando o fluxo opt-in pede Playable Save/Load Lite local.
- `metadata.audioLite` e um envelope interno opcional do HTML, gerado apenas quando o fluxo opt-in pede Audio Lite v1 diagnostico.
- `metadata.audioBrowserPreview` e um envelope interno opcional do renderer, derivado de `Audio Browser Preview v1` e gerado apenas quando o fluxo opt-in pede preview local de bancos/eventos.
- `metadata.spriteAnimation` e um envelope interno opcional do HTML, derivado de `SpriteAnimationReport v1` e gerado apenas quando o fluxo opt-in pede animacao local de sprites asset-backed.
- `metadata.atlasMaterial` e um envelope interno opcional do HTML, derivado de `Atlas/Material Manifest v1` e gerado apenas quando o fluxo opt-in pede consumo sprite-only de atlas.
- `metadata.uiSystem` e um envelope interno opcional do HTML, derivado de `UiSystemReport v1` e gerado apenas quando o fluxo opt-in pede UI System v1 visual.
- `metadata.browserUiInputPreview` e um envelope interno opcional do HTML, derivado dos reports de UI e gerado apenas quando o fluxo opt-in pede preview local de input UI.
- o loop visual local usa `requestAnimationFrame` apenas para redraw continuo do estado atual.

## Comportamento

- desenha `drawCalls` em um unico `canvas`;
- draw calls `sprite` tentam `new Image()` com `assetSrc` quando presente e renderizam com `drawImage`.
- se `assetSrc` falhar por `Image.onerror` ou ainda estiver carregando no primeiro frame, a demo cai no fallback visual deterministico do `rect`;
- mantem um loop visual local de redraw no browser;
- o loop visual nao altera simulacao, tick, systems ou posicao por conta propria;
- captura teclado real via `keydown` no proprio `canvas`;
- o `canvas` permanece focavel com `tabindex="0"`; o HTML tenta focar no load e volta a focar no clique;
- o HTML expoe instrucoes locais estaveis para clique/foco e movimento por teclado;
- usa a convencao compativel com `InputIntent v1`:
  - `ArrowRight` ou `KeyD` -> `x +1`
  - `ArrowLeft` ou `KeyA` -> `x -1`
  - `ArrowUp` ou `KeyW` -> `y -1`
  - `ArrowDown` ou `KeyS` -> `y +1`
- aplica `4 px` por keydown valido;
- com `movementBlocking` opt-in, calcula uma posicao candidata antes de mover e bloqueia localmente se o bounds controlavel sobrepor `collision.bounds` solido ou tile solido de `tile.layer`;
- sem `movementBlocking`, o movimento local continua livre como antes;
- faz redraw continuo e tambem logo apos cada input valido;
- expoe controle local `Pause rendering` / `Resume rendering` para pausar ou retomar apenas o redraw loop;
- o botao `Reset` restaura a posicao inicial do snapshot, zera o contador local de inputs e reinicia Sprite Animation opt-in no primeiro frame;
- com `gameplayHud` opt-in, exibe Browser Gameplay HUD Lite com entidade controlada, tick do snapshot, posicao atual, inputs locais, movimentos bloqueados, ultimo input, ultimo resultado, rendering `running/paused` e movement blocking `enabled/disabled`;
- sem `gameplayHud`, o HTML nao embute o bloco `browser-gameplay-hud` nem o payload `metadata.gameplayHud`;
- com `gameplayHud` e sem `movementBlocking`, `blocked moves` permanece `0` e o HUD mostra movement blocking `disabled`;
- com `gameplayHud` e `movementBlocking`, movimentos bloqueados incrementam `blocked moves` e mostram ultimo resultado `blocked`;
- com `playableSaveLoad` opt-in, exibe controles locais `Export State`, `Import State`, textarea JSON e mensagem curta de erro/importacao;
- o formato exportado e browser-local: `kind: "browser.playable-demo.local-state"`, `version: 1`, `sceneId`, `tick`, `controlledEntityId`, `positions`, `options` e, quando HUD esta ativo, `gameplayHud`;
- import restaura a posicao local do controlavel e atualiza o HUD quando ele esta ativo; se o JSON for invalido ou incompatível com a cena atual, a demo mostra erro curto e preserva o estado atual;
- com `audioLite` opt-in, embute metadata de `audio.clip` e controles diagnosticos locais `Enable Audio Lite` e `Trigger manual cue`;
- Audio Lite no browser nao forca autoplay; triggers so tentam emitir cue diagnostico apos gesto do usuario e usam fallback silencioso quando necessario;
- com `audioBrowserPreview` opt-in, expoe botoes locais para `scene.start`, `ui.navigate`, `ui.activate`, `player.move`, `player.blocked` e `manual.preview`, reutilizando os keydowns locais do canvas quando esses caminhos ja existem na demo;
- Audio Browser Preview no browser nao toca `src` real; usa cue diagnostico browser-local pequeno, sem `fetch`, URL remota ou autoplay;
- com `spriteAnimation` opt-in, embute metadata de `visual.sprite.animation` e anima drawCalls `sprite` asset-backed por crop local de sprite-sheet;
- sem `assetSrc` carregavel ou sem drawCall `sprite` compativel, Sprite Animation preserva o fallback visual atual;
- com `atlasMaterial` opt-in, embute metadata de atlas/material e desenha drawCalls `sprite` por source rect do atlas, sem alterar `RenderSnapshot v1`;
- Atlas Material v1 no browser e sprite-only neste slice; `tile.layer` continua renderizando os `rect` do snapshot;
- Atlas Material v1 e Sprite Animation v1 nao se compoem neste slice; as interfaces publicas rejeitam a combinacao;
- com `uiSystem` opt-in, embute metadata de `ui.screen` e renderiza um overlay DOM passivo em screen-space sobre o canvas;
- UI System no browser renderiza apenas screens ativas, em ordem deterministica, sem input, binding, foco ou substituicao do HUD Lite;
- com `uiSystem` e `uiInputPreview` opt-in, a Browser Demo adiciona status local e navega/ativa actions de `ui.action.semantics` pelo listener de teclado do `canvas`;
- Browser UI Input Preview v1 reutiliza a semantica de `UiExplicitInput v1` para `navigate previous|next` e `activate`, mas nao altera `InputIntent v1`, loop, replay, savegame ou `RenderSnapshot v1`;
- quando a UI focada nao tem actions, o preview mostra no-op e deixa o movimento local da demo continuar;
- `Pause rendering`, `Resume rendering` e `Reset` sao controles locais do HTML autocontido e nao alteram contratos v1 publicados;
- se a entidade controlavel configurada nao existir, faz fallback deterministico para o primeiro rect do snapshot; se nao houver rect, a demo permanece sem alvo controlavel;
- nao importa o runtime Node no browser;
- nao usa `Date.now`, `new Date`, `performance.now`, `fetch`, rede, scripts externos, `link href`, `import(`, `localStorage`, `sessionStorage`, `IndexedDB` ou dependencia de canvas libs;
- nao executa loop de jogo completo, tick continuo, systems de gameplay ou simulacao realtime do engine neste slice.
- o blocking local da Browser Demo e diagnostico/interativo, nao substitui `run-loop` nem `MovementBlockingReport v1`.

## CLI e MCP

- CLI: `render-browser-demo <scene> [--tick <n>] [--width <n>] [--height <n>] [--asset-manifest <path>] [--atlas-material-manifest <path>] [--movement-blocking] [--gameplay-hud] [--playable-save-load] [--audio-event-bank <path>] [--audio-lite] [--sprite-animation] [--ui-system] [--ui-input-preview] [--out <path>] [--json]`
- MCP: `render_browser_demo(path, tick?, width?, height?, assetManifestPath?, atlasMaterialManifestPath?, movementBlocking?, gameplayHud?, playableSaveLoad?, audioEventBankPath?, audioLite?, spriteAnimation?, uiSystem?, uiInputPreview?)`

Exemplo para gerar um arquivo HTML:

```bash
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/tutorial.scene.json --tick 4 --width 320 --height 180 --out ./tmp/tutorial-browser-demo.html
```

Exemplo com blocking local opt-in:

```bash
node ./engine/runtime/src/cli.mjs render-browser-demo ./engine/runtime/test/fixtures/movement-blocking-tile-blocked.scene.json --movement-blocking --out ./tmp/tile-blocking-browser-demo.html --json
```

Exemplo com HUD Lite local opt-in na cena V1 Small 2D:

```bash
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/v1-small-2d.scene.json --gameplay-hud --movement-blocking --out ./tmp/v1-small-2d-hud.html --json
```

Exemplo com Playable Save/Load Lite local opt-in:

```bash
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/v1-small-2d.scene.json --gameplay-hud --movement-blocking --playable-save-load --out ./tmp/v1-small-2d-save-load.html --json
```

Exemplo com Audio Lite diagnostico opt-in:

```bash
node ./engine/runtime/src/cli.mjs render-browser-demo ./engine/runtime/test/fixtures/audio-lite-sfx.scene.json --audio-lite --out ./tmp/audio-lite-browser-demo.html --json
```

Exemplo com Audio Browser Preview v1 local opt-in:

```bash
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/audio-game-feedback.scene.json --audio-event-bank ./scenes/audio-game-feedback.audio-event-bank.json --out ./tmp/audio-browser-preview.html --json
```

Exemplo com Sprite Animation v1 visual opt-in:

```bash
node ./engine/runtime/src/cli.mjs render-browser-demo ./engine/runtime/test/fixtures/sprite-animation-idle.scene.json --asset-manifest ./fixtures/assets/valid.asset-manifest.json --sprite-animation --out ./tmp/sprite-animation-browser-demo.html --json
```

Exemplo com Atlas/Material Manifest v1 sprite-only opt-in:

```bash
node ./engine/runtime/src/cli.mjs render-browser-demo ./engine/runtime/test/fixtures/atlas-material/atlas-sprite-consumption.scene.json --atlas-material-manifest ./engine/runtime/test/fixtures/atlas-material/starter.atlas-material.json --out ./tmp/atlas-browser-demo.html --json
```

Exemplo com UI System v1 visual opt-in:

```bash
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/ui-production-screens.scene.json --ui-system --out ./tmp/ui-production-browser-demo.html --json
```

Exemplo com Browser UI Input Preview v1 opt-in:

```bash
node ./engine/runtime/src/cli.mjs render-browser-demo ./scenes/ui-action-semantics.scene.json --ui-system --ui-input-preview --out ./tmp/ui-input-preview-browser-demo.html --json
```

Depois de gerar com `--out`, abra o arquivo HTML diretamente no navegador. A demo sem `--asset-manifest` e autocontida: nao precisa de servidor local, assets reais ou runtime Node no cliente. Quando `--asset-manifest` e usado, o HTML continua single-file e deterministico, mas nao e portavel sozinho porque referencia imagens locais por `file:///...`; se o arquivo for movido sem os assets, o fallback `rect` preserva funcionamento basico.

Envelope minimo de CLI `--json` e MCP `structuredContent`:

```json
{
  "browserDemoVersion": 1,
  "scene": "tutorial",
  "tick": 4,
  "html": "<!DOCTYPE html>\n..."
}
```

No CLI, `outputPath` so aparece quando `--out` e usado.

### Movement Blocking Local

- `--movement-blocking` no CLI e `movementBlocking: true` no MCP embutem dados locais de blocking no HTML.
- os dados sao internos ao payload inline da demo e nao alteram `RenderSnapshot v1` nem o envelope publico `browserDemoVersion`.
- blockers de entidade usam `collision.bounds` solido.
- blockers de tile usam entries `rect` de `tile.layer.fields.palette` com `solid: true`.
- `camera.viewport` e respeitado porque os bounds embutidos usam a mesma coordenada de tela dos drawCalls renderizados.
- o resultado e deterministico para a mesma cena, snapshot, manifesto e opcoes.

### Browser Gameplay HUD Lite Local

- `--gameplay-hud` no CLI e `gameplayHud: true` no MCP embutem HUD Lite local no HTML.
- o HUD e diagnostico e browser-local; ele nao e um sistema de UI completo do engine.
- o HUD deriva apenas do snapshot, da entidade controlavel, do estado local de input e do metadata interno de blocking quando presente.
- `inputs local` conta movimentos aplicados; movimentos bloqueados ficam em `blocked moves`.
- `last result` usa valores simples: `idle`, `moved`, `blocked`, `ignored` ou `reset`.
- `rendering` mostra apenas o estado do redraw loop local (`running` ou `paused`), nao um tick de simulacao do engine.
- o HUD nao altera `RenderSnapshot v1`, `InputIntent v1`, `MovementBlockingReport v1`, `TileCollisionReport v1`, `run-loop` ou o envelope publico `browserDemoVersion`.

### Playable Save/Load Lite Local

- `--playable-save-load` no CLI e `playableSaveLoad: true` no MCP embutem controles locais de export/import no HTML.
- contrato do JSON local: `docs/BROWSER_PLAYABLE_DEMO_LOCAL_STATE_V1.md`.
- o estado exportado e local a pagina e nao e `savegame v1`.
- o formato minimo usa `kind: "browser.playable-demo.local-state"` e `version: 1`.
- `positions` salva apenas posicoes locais de entidades controladas pela demo; hoje o foco e a cena `scenes/v1-small-2d.scene.json`.
- `options` registra `movementBlocking`, `gameplayHud` e `playableSaveLoad` para rejeitar import incompatível com o HTML atual.
- quando `gameplayHud` esta ativo, `gameplayHud` salva `inputs`, `blockedMoves`, `lastInput` e `lastResult`.
- `Export State` escreve JSON deterministico no textarea local; `Import State` le esse textarea e restaura a posicao local.
- import com `movementBlocking` ativo rejeita posicoes bloqueadas por bounds/tile solido para preservar a regra local da demo.
- se nao houver entidade controlavel no snapshot, a demo nao renderiza os controles de Playable Save/Load Lite.
- nao usa `localStorage`, `sessionStorage`, `IndexedDB`, rede, disco, autosave, `save-state`, `load-save` ou `State Snapshot v1`.
- nao substitui Save/Load v1 existente; e apenas uma conveniencia jogavel e manual da Browser Playable Demo.

### Audio Lite Local

- `--audio-lite` no CLI e `audioLite: true` no MCP embutem metadata e controles diagnosticos de Audio Lite v1.
- o HTML lista clips/triggers declarados por `audio.clip` e expoe contadores locais de cues.
- o browser nao inicia audio no load; `onDemoStart` so e registrado apos o botao `Enable Audio Lite`.
- `onMove` e `onBlockedMove` sao registrados em keydowns locais quando ha clips declarados para esses triggers.
- `manual` pode ser acionado por `Trigger manual cue`.
- se `AudioContext` nao estiver disponivel ou for bloqueado, o HTML preserva fallback silencioso e o contador diagnostico.
- nao usa `fetch`, rede, storage, scripts externos, imports dinamicos ou autoplay forcado.

### Audio Browser Preview Local

- `--audio-event-bank <manifest>` no CLI e `audioEventBankPath` no MCP embutem o preview local de `Audio Browser Preview v1`.
- o preview deriva de `AudioEventBankReport v1`, mas permanece browser-only e pequeno.
- o HTML renderiza botoes dedicados para `scene.start`, `ui.navigate`, `ui.activate`, `player.move`, `player.blocked` e `manual.preview`.
- `ui.navigate`, `ui.activate`, `player.move` e `player.blocked` tambem podem ser disparados pelos keydowns locais da Browser Demo quando esses caminhos ja existem.
- o cue local usa apenas oscillator diagnostico pequeno; nao toca `audio.clip.fields.src`, nao usa `fetch`, rede, imports dinamicos, storage ou autoplay.
- `--audio-lite` e `--audio-event-bank` sao mutuamente exclusivos neste slice.
- `export-html-game` e `export-portable-html-game` nao aceitam nem embutem Audio Browser Preview v1; `--audio-event-bank` fora de `render-browser-demo` falha de forma previsivel no CLI.

### Sprite Animation Local

- `--sprite-animation` no CLI e `spriteAnimation: true` no MCP embutem metadata e animacao local de `Sprite Animation v1`.
- o HTML deriva esse metadata de `SpriteAnimationReport v1`.
- a animacao visual so afeta drawCalls `sprite` com `assetSrc` carregavel, normalmente quando `--asset-manifest` / `assetManifestPath` e fornecido.
- o browser acumula deltas locais do `requestAnimationFrame`, sem tocar no tick do engine; `Reset` reinicia no primeiro frame e pausa/resume congela o relogio sem salto. Ver `docs/SPRITE_ANIMATION_V1.md`.
- sem opt-in, o HTML nao embute `metadata.spriteAnimation`.

### Atlas/Material Local

- `--atlas-material-manifest` no CLI e `atlasMaterialManifestPath` no MCP embutem metadata sprite-only de Atlas/Material Manifest v1.
- O binding v1 usa `visual.sprite.fields.atlasBindingId` como id explicito para `sprites[].id` do manifesto atlas/material quando o opt-in esta presente.
- `visual.sprite.fields.assetId` continua obrigatorio e preserva o fallback sem manifesto; o uso legado de `assetId` como binding logico permanece apenas para compatibilidade.
- O runtime resolve o binding para o `assetId` do atlas, materializa `assetSrc` a partir do `Asset Manifest v1` referenciado e adiciona source rect em `metadata.atlasMaterial`.
- `metadata.atlasMaterial` inclui `atlasRegionBindingContractVersion: 1`, `hashAlgorithm: "sha256"`, `bindingHash` e `bindingSource` por sprite para regressao estrutural do sidecar.
- Se `atlasBindingId` for declarado e nao existir em `sprites[].id`, runtime/CLI/MCP falham de forma previsivel antes de gerar HTML.
- O HTML desenha o recorte do atlas por `drawImage` com source rect e preserva fallback `rect` se a imagem local nao carregar.
- `sampler: "nearest"` desliga `imageSmoothingEnabled` apenas durante o draw daquele sprite; materiais nao criam passes, shaders ou sort novo.
- `--asset-manifest` e `--atlas-material-manifest` sao mutuamente exclusivos.
- `--sprite-animation` e `--atlas-material-manifest` sao mutuamente exclusivos neste slice.
- `tiles[]` do manifesto continuam report-only; `tile.layer` segue renderizando os `rect` do snapshot.
- sem opt-in, o HTML nao embute `metadata.atlasMaterial`.

### UI System Local

- `--ui-system` no CLI e `uiSystem: true` no MCP embutem metadata e overlay visual de UI System v1.
- o overlay deriva de `UiSystemReport v1`, incluindo prefabs resolvidos quando a cena e carregada por path.
- `scenes/ui-production-screens.scene.json` cobre o caso publico de menu/HUD ativos e pause autoravel inativo por `ui.screen`.
- somente screens `active: true` geram DOM visual.
- `panel` e `label` sao os unicos widgets renderizados.
- coordenadas de UI sao screen-space e nao recebem offset de `camera.viewport`.
- o overlay e passivo (`pointer-events: none`) e nao captura input.
- HUD Lite, Playable Save/Load Lite e Audio Lite continuam blocos locais independentes e nao sao ativados implicitamente por `--ui-system`.
- sem opt-in, o HTML nao embute `metadata.uiSystem` nem `browser-ui-system`.

### Browser UI Input Preview Local

- `--ui-input-preview` no CLI e `uiInputPreview: true` no MCP exigem `--ui-system` / `uiSystem: true`.
- o HTML embute `metadata.browserUiInputPreview` e o status `browser-ui-input-preview-status` apenas com esse opt-in.
- o preview usa `UiActionSemanticsReport v1`, `UiLocalScreenStateReport v1` e a semantica de `UiExplicitInput v1`.
- `ArrowRight`, `ArrowDown`, `KeyD` e `KeyS` navegam para a proxima action; `ArrowLeft`, `ArrowUp`, `KeyA` e `KeyW` navegam para a anterior; `Enter`, `NumpadEnter` e `Space` ativam a action focada.
- widgets acionaveis recebem `data-ui-preview-action-id`; foco e ativacao sao marcados localmente por atributos `data-ui-preview-*`.
- `render-browser-demo --ui-system` sem `--ui-input-preview` nao embute sideband, status ou handler do preview.
- `export-html-game` e `export-portable-html-game` nao aceitam nem embutem Browser UI Input Preview v1; `--ui-input-preview` fora de `render-browser-demo` falha de forma previsivel no CLI.

### Asset Manifest Local

- `render-browser-demo --asset-manifest <path>` e `render_browser_demo(assetManifestPath)` materializam `assetSrc` para `file:///...` local a partir do diretorio do manifesto.
- cenas com `visual.sprite.fields.assetId` usam o mesmo caminho local quando o manifesto e fornecido.
- o HTML de runtime faz carregamento local (`Image.src = assetSrc`) e `drawImage` quando a imagem estiver disponivel.
- se a imagem nao carregar, o fallback segue no `rect` e o demo continua funcional sem quebrar.
- no manifesto, `assets[].src` continua relativo por design; paths absolutos e traversal continuam proibidos.
- no HTML da browser demo, o `assetSrc` validado e resolvido para `file:///...` local.
- esse fluxo nao e asset bundling portavel; Simple HTML Export v1 tambem nao copia assets reais.

## Fora de escopo

- nao e runtime jogavel completo do engine ainda;
- nao e editor;
- nao usa Pixi, Three ou WebGL;
- nao usa backend grafico externo;
- nao altera o loop headless;
- nao salva estado automaticamente;
- nao usa `localStorage`;
- nao usa `sessionStorage` ou `IndexedDB`;
- nao usa rede;
- nao substitui `State Snapshot v1`, `savegame v1`, `save-state` ou `load-save`;
- nao cria/transforma pipeline de assets reais no runtime;
- nao cria servidor web.
- nao cria UI system completo, menus, layout engine ou HUD canonico de jogo.
- nao cria binding, navegacao, foco, widgets interativos ou save de estado de UI.
- nao leva Sprite Animation visual para Simple HTML Export v1 neste slice.
