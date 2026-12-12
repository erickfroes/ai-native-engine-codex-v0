# Browser Audio Preview v1

## Objetivo

Consumir `AudioEventBankReport v1` apenas na Browser Playable Demo como preview local pequeno e browser-only de cues de audio, sem playback real de asset e sem expandir exports HTML.

## Superficies

- runtime helper: `buildAudioBrowserPreviewMetadataV1(manifestPath, { sceneAbsolutePath? })`;
- runtime Browser Demo: `createBrowserPlayableDemoMetadataV1(scene, renderSnapshot, { audioBrowserPreview })`;
- CLI: `render-browser-demo <scene> --audio-event-bank <manifest> [--json]`;
- MCP: `render_browser_demo({ path, audioEventBankPath })`.

## Comportamento

- cobre `scene.start`, `ui.navigate`, `ui.activate`, `player.move`, `player.blocked` e `manual.preview`;
- renderiza botoes locais para todos os seis eventos;
- reutiliza o input do `canvas` para disparar `ui.navigate`, `ui.activate`, `player.move` e `player.blocked` quando esses caminhos ja estao ativos na Browser Demo;
- inicia o cue local apenas depois de clique ou keydown do usuario; nao faz autoplay;
- cria `AudioContext` sob gesto, chama `resume()` quando ele esta suspenso e informa `Audio unavailable` quando a API ou o inicio do cue falha; o contador indica tentativas locais, nao confirma audicao;
- usa oscillator/browser cue diagnostico pequeno, sem `src` real, `fetch`, URL remota, storage, import dinamico ou rede;
- `--audio-lite` e `--audio-event-bank` sao mutuamente exclusivos neste slice;
- `export-html-game` e `export-portable-html-game` permanecem passivos; `--audio-event-bank` fora de `render-browser-demo` falha de forma previsivel;
- guardrail de HTML: delta maximo de `3 * 1024` bytes sobre a Browser Demo base.

H05 mediu delta de 3.014 bytes na cena publica `audio-game-feedback` (limite: 3.072 bytes). O CSS do painel acompanha o opt-in de preview, mesmo sem Audio Lite.

## Validacao

```bash
node --test engine/runtime/test/browser-playable-demo-runtime.test.mjs
node --test engine/runtime/test/cli-render-browser-demo.test.mjs
node --test engine/runtime/test/browser-playable-demo-cross-interface.integration.test.mjs
node --test tools/mcp-server/test/mcp-server.test.mjs
npm run validate:scenes
node tools/browser-h05-smoke.mjs
```

O smoke usa Chrome real por CDP, injeta apenas instrumentacao sobre Web Audio nativo e envia gestos por `Input.dispatchMouseEvent`/`Input.dispatchKeyEvent`. Verifica estado do contexto, chamadas do oscilador, foco, input, canvas/reset e fallback sem API. Chamadas e estado `running` nao provam que uma pessoa ouviu o cue.

## Fora de escopo

- playback real de `audio.clip.fields.src`;
- export HTML/portatil com audio inline;
- mixer, streaming, spatial audio, backend dedicado ou editor;
- mutar `AudioLiteReport v1`, `AudioEventBankReport v1`, `RenderSnapshot v1`, loop, replay ou save/load.
