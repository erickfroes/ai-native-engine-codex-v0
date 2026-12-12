# Jogo V2 pequeno integrado (H09)

`scenes/v2-mini/v2-mini.game-pack.json` define **Lantern Trail**, um jogo de duas cenas (`trail` e `grove`). O jogador inicia pelo menu, anda no grid com setas/WASD, atravessa o portao na primeira cena e chega ao objetivo na segunda. O HUD exibe cena e movimentos. O export H09 gera um HTML independente com o sprite PNG embutido e feedback Web Audio sintetizado apos gesto para transicao e objetivo.

## Contrato

- `docs/schemas/v2-game-pack-v1.schema.json` descreve o manifesto externo: `gameVersion: 1`, ID, titulo, cena inicial, manifesto de assets e cenas com dimensoes, spawn, saida/destino ou objetivo. O loader H09 exige exatamente duas cenas, saida da cena inicial para a outra cena com objetivo final, paths relativos contidos no diretorio do pack, Asset Manifest v1 valido e ambas as cenas com validacao estrita. A celula de movimento tem 32 px e o viewport deve corresponder ao grid.
- O loader H09 tambem exige que `gate.<nextSceneId>` na cena de saida e `goal.lantern` na cena final existam com `transform` de coordenadas inteiras e coincidam com `exit`/`goal` do pack multiplicados por 32 px. Aceita `transform.fields.position.{x,y}` ou `transform.fields.{x,y}` apos resolucao de prefab. `camera.viewport`, quando presente, deve ter origem `(0,0)`, pois o jogador no HTML usa diretamente as coordenadas do grid no canvas. Pack e cena divergentes falham antes do fluxo de save ou da geracao de HTML; essa regra e especifica do pack H09, sem alterar Scene Document v1 nem `validate_scene` legado.
- Packs H09 antes aceitos com marcador ausente/desalinhado ou camera deslocada agora falham no load e precisam corrigir a cena para a posicao operacional do pack. O formato `gameVersion: 1`, a sessao e o save permanecem iguais; nao ha migracao de payload.
- `docs/schemas/v2-game-session-v1.schema.json` descreve o estado pequeno: fase `menu | playing | complete`, cena, posicao, movimentos e transicoes. `start` entra na cena inicial; `move` aceita apenas delta cardinal unitario, ignora bordas, muda de cena ao entrar na saida e completa ao entrar no objetivo. Estado e actions sao validados pelo mesmo core puro em Node e no HTML.
- `gameSessionToStateSnapshotV1` representa a sessao como `StateSnapshot v1`, com componente `game.session`, `tick = moves` e `seed = 1`. A CLI, quando recebe `--save-out`, publica esse snapshot no envelope **Savegame v1 canonico** e o recarrega para verificar o round-trip. No navegador, Save/Load usa o payload `StateSnapshot v1` em textarea e, quando permitido, `localStorage`; nao gera o envelope/checksum de Savegame v1. O JSON da textarea pode ser copiado para transportar o estado entre arquivos/sessoes.
- `export-v2-game` e uma superficie nova opt-in. `export-html-game` e `export-portable-html-game` anteriores preservam seus contratos passivos. O feedback de audio H09 usa oscilador Web Audio; nao e playback de arquivo de audio. A tela nao executa ECS systems, rota automatica, physics ou rede.

## Reproduzir

```bash
node engine/runtime/src/cli.mjs run-v2-game scenes/v2-mini/v2-mini.game-pack.json --actions scenes/v2-mini/complete.actions.json --save-out tmp/h09-save --json
node engine/runtime/src/cli.mjs export-v2-game scenes/v2-mini/v2-mini.game-pack.json --out tmp/lantern-trail.html --json
npm run smoke:h09:browser
```

As tools MCP equivalentes sao `run_v2_game` (`path`, `actions`, `saveOutDir?`) e `export_v2_game` (`path`, `outputPath`). O smoke abre no Chrome uma copia do HTML em diretorio temporario isolado e exercita menu, movimento, transicao, save, reload/load, objetivo, sprite e cues. O jogo redesenha ao exibir o estado apos acao ou carregar imagem: 17 drawCalls logicas por cena (15 tiles, 1 marcador, 1 sprite), sem loop RAF ocioso. Nao ha meta medida de frame time ou baseline de pixel neste slice.

A matriz posterior em `docs/V2_REGRESSION_MATRIX.md` fixa baselines visuais estruturais/bytes e acrescenta negativos de pack, asset e save, alem de medicao local de redraw/export. Nao ha pixel-diff nem budget universal de frame time.

O hardening de consistencia pack↔marcadores acrescenta sete negativos para objetivo/saida deslocados, marcadores ausentes, transform ausente/fracionario e camera deslocada. Fluxo e export runtime/CLI/MCP rejeitam os casos sem criar HTML parcial; o pack original e Long Grove passam no Chrome real. `npm run smoke` passou com 957/957 testes e `validate:scenes` 10/10. O HTML original manteve 20.218 bytes e o hash da matriz.
