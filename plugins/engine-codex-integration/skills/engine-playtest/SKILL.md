---
name: engine-playtest
description: Exercitar Lantern Trail pelo MCP do projeto AI-Native Engine e conferir a transição e o objetivo sem editar o jogo. Para autoria use as skills do checkout.
---

# Verificar o jogo de referência

Use um checkout confiável da AI-Native Engine aberto na raiz. Confirme a
disponibilidade do servidor de projeto `ai_engine_tools` e os schemas publicados
pelo método MCP tools/list. Este plugin fornece instruções. Se o servidor estiver ausente,
registre a limitação e use o teste equivalente do checkout quando disponível.
Não instale servidores nem execute código de um projeto desconhecido.

1. Chame `validate_scene` e `validate_scene_strict` para cada path
   `scenes/v2-mini/trail.scene.json` e `scenes/v2-mini/grove.scene.json`.
   Verifique o sucesso MCP e o campo `valid` de cada relatório.
2. Execute `run_v2_game` com os argumentos abaixo, sem destino de save.

```json
{
  "path": "scenes/v2-mini/v2-mini.game-pack.json",
  "actions": [
    {"type":"start"},
    {"type":"move","dx":1,"dy":0},
    {"type":"move","dx":1,"dy":0},
    {"type":"move","dx":1,"dy":0},
    {"type":"move","dx":1,"dy":0},
    {"type":"move","dx":1,"dy":0}
  ]
}
```

3. Compare o último item de `structuredContent.states` com a expectativa
   `phase=complete`, `sceneId=grove`, `transitions=1`. Localize a primeira
   divergência na sequência se houver falha.
4. Se a sessão não expõe o servidor, execute `npm run verify:codex` na raiz
   do checkout confiável quando a execução de testes estiver autorizada. O
   comando usa o servidor stdio e a sequência acima sem gravar save ou export.
   Se faltar o checkout ou o teste, registre a limitação.

Relate interface, versão disponível, estado final observado e lacunas. O fluxo
headless não certifica o HTML, o navegador nem a produção de outro jogo.
