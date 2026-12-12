# MCP Input Schema Enforcement v1

H04B aplica o `inputSchema` anunciado em `tools/list` a cada `tools/call` antes do despacho. As 44 ferramentas do checkpoint inicial passaram a 46 com o [jogo H09](V2_INTEGRATED_GAME_H09.md). Todas exigem um objeto com propriedades obrigatórias e rejeitam chaves extras. O [catálogo](../tools/mcp-server/src/tool-catalog.mjs) inclui strings, inteiros, booleanos e arrays. Além das listas de strings, `run_v2_game.actions` aceita uma lista de objetos discriminados por `oneOf` para `start` ou `move`. A validade do movimento cardinal é decidida pelo domínio.

Para argumentos invalidos, `tools/call` retorna `isError: true`, texto curto e `structuredContent`:

```json
{
  "ok": false,
  "errorName": "ToolInputError",
  "errorMessage": "validate_scene: unexpected argument `debug`.",
  "issues": [
    { "path": "$.debug", "message": "is not allowed by schema" }
  ]
}
```

`issues` inclui todos os erros de schema em ordem deterministica; `errorMessage` resume o primeiro erro, priorizando propriedade extra para facilitar diagnostico. Argumentos ausentes viram objeto vazio e recebem issues de campos obrigatorios. `null`, array ou escalar explicitos recebem issue em `$`. A validacao usa o mesmo subconjunto de JSON Schema do runtime; strings em branco sao rejeitadas pela regra de compatibilidade desse validador.

Nome de tool desconhecido continua erro JSON-RPC `-32602`. Erros de dominio com argumentos validos continuam como resultado da tool, com seu report proprio (por exemplo `SceneValidationReport v1` ou `SceneStrictValidationReport v1`) e `isError` correspondente. Checagens semanticas especificas, como `ticks >= 0`, dimensoes positivas, paths contidos no repositorio e combinacoes de opcoes, continuam depois do gate de schema. Esses limites nao foram adicionados aos `inputSchema` neste slice.
