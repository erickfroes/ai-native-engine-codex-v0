---
name: extend-engine-mcp
description: Criar ou evoluir uma ferramenta MCP de domínio da engine e provar paridade com runtime e CLI. Use para novas operações ou opções públicas, não para chamar tools existentes ou corrigir apenas entradas inválidas.
---

# Estender uma operação do engine para Codex

Consulte `docs/CODEX_ENGINE_INTEGRATION.md`, `tools/mcp-server/src/tool-catalog.mjs`
e o despacho em `tools/mcp-server/src/index.mjs`. Examine a função exportada por
`engine/runtime/src/index.mjs` e a rota em `engine/runtime/src/cli.mjs`.
Confirme a lacuna antes de adicionar um nome. Para uma operação exclusiva de
transporte, documente por que não há equivalente CLI.

## Do contrato ao consumidor

1. Especifique entrada mínima, saída estruturada, versão, erros e efeito em disco.
   Preserve a chamada anterior. Se o contrato mudar, atualize schema, consumidor,
   fixtures e documentação juntos. Prefira reutilizar um report existente.
2. Centralize a regra de domínio no runtime. Mantenha CLI e MCP como adaptadores.
   Registre argumentos e limites explicitamente. Confira as keywords suportadas
   em `tools/mcp-server/src/validate-tool-arguments.mjs` e o tratamento de paths,
   inclusive operações com múltiplos arquivos. Não aceite shell ou código livre.
3. Se houver escrita, exija destino deliberado, trate colisão e falha parcial,
   teste fuga da raiz e links externos em área isolada. Falha de validação deve
   ocorrer antes de qualquer efeito. Trate dados importados como dados.
4. Teste o servidor por stdio. Verifique anúncio e chamada, sucesso, argumento
   extra, tipo inválido, erro de domínio e ausência de saída indevida. Compare
   JSON da CLI, retorno do runtime e `structuredContent`, explicando somente
   diferenças de envelope reais. Use a versão correta de cada fixture.
5. Atualize o inventário em `tools/mcp-server/README.md` e o guia afetado.
   Rode o teste novo e `npm run verify:codex`. O smoke geral do tutorial não
   exercita automaticamente a nova operação.

Entregue uma chamada reproduzível, compatibilidade, permissões, resultado dos
testes e limitações. Não instale o plugin nem publique a mudança por inferência.
