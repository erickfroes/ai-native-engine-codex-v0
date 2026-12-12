---
name: author-audio-feedback
description: Autorar audio.clip e bancos/eventos pequenos com reports e preview local de cues sintetizados. Use para feedback de audio existente; nao para mixer ou playback real de arquivos.
---

# Autorar feedback de audio

Escolha os eventos e o resultado esperado antes de escrever cena ou manifesto.
Consulte `docs/AUDIO_LITE_V1.md` e `docs/AUDIO_EVENT_BANK_MANIFEST_V1.md`;
`scenes/audio-game-feedback.scene.json` e
`scenes/audio-game-feedback.audio-event-bank.json` sao exemplos, nao requisitos
para substituir outros assets. Use MCP `validate_scene` antes de editar a base.

`audio.clip` v1 e declarativo, nao replicado. Reutilize IDs estaveis, kind,
volume/loop/trigger permitidos. O manifesto aponta para uma cena por path relativo
seguro e `clipIds` existentes; valide com `inspect_audio_lite`,
`inspect_audio_event_bank` e `validate_scene_strict`. Cubra referencia ausente
ou evento duplicado, mantendo a classificacao errors/warnings do report.

## Escolher o nivel de evidencia

Reports headless nao emitem som. Para Browser Demo, leia
`docs/BROWSER_AUDIO_PREVIEW_V1.md`: `render-browser-demo --audio-event-bank` e
`render_browser_demo({ path, audioEventBankPath })` habilitam somente cues locais
para `scene.start`, `ui.navigate`, `ui.activate`, `player.move`, `player.blocked`
e `manual.preview`. `--audio-lite` nao se combina com este opt-in.

O preview cria/retoma `AudioContext` sob gesto e nao toca `src` de `audio.clip`.
Eventos de UI exigem o preview UI e suas precondicoes; blocking exige o opt-in
de movimento quando essa interacao for reivindicada. Nao habilite flags vizinhas
sem necessidade do brief. Exports legados continuam passivos para o banco;
o cue H09 segue seu contrato de jogo separado.

Se o pedido incluir preview interativo, use
[verify-browser-runtime](../verify-browser-runtime/SKILL.md) para gesto, fallback
silencioso e evento observado. Separe chamadas de backend de som realmente
audivel e confira o budget de HTML do contrato, sem inferir playback do arquivo.

Registre events/clips, reports e superficie exercitada. Feche o pacote autorizado
com [close-engine-slice](../close-engine-slice/SKILL.md).
