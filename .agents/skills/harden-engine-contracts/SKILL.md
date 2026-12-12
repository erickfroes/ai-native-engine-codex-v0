---
name: harden-engine-contracts
description: Corrigir entradas invalidas aceitas por schemas, registro de systems ou MCP, com negativos e paridade runtime/CLI/MCP. Nao use para mera autoria ou validacao de cena valida.
---

# Fortalecer contratos do engine

Os caminhos abaixo são relativos à raiz deste repositório.
Leia o item correspondente em `docs/ENGINE_HARDENING_PLAN.md` antes de escolher
entre correção compatível e um contrato novo opt-in.

## Localizar a fronteira

- Schemas públicos ficam em `schemas/` e `docs/schemas/`.
- O subconjunto implementado está em `engine/runtime/src/schema/mini-json-schema.mjs`.
- Validação de cena: `engine/runtime/src/scene/validate-scene.mjs`.
- Systems conhecidos: `engine/runtime/src/systems/system-registry.mjs`.
- Argumentos MCP anunciados: `tools/mcp-server/src/tool-catalog.mjs`.
- CLI: `engine/runtime/src/cli.mjs`; transporte MCP: `tools/mcp-server/src/index.mjs`.

Compare o schema declarado, o suporte efetivo e a forma como o consumidor chama
o validador. Um schema publicado não prova que suas keywords são aplicadas.

## Reproduzir antes de corrigir

1. Parta de uma entrada válida e altere uma regra por caso: `const`, união de tipos,
   condicionais, campo obrigatório ou `additionalProperties: false`.
2. Demonstre a aceitação indevida ou a exceção bruta. Preserve a entrada positiva.
3. Escolha entre implementar o subconjunto necessário ou usar um validador compatível,
   registrando custo, resolução de referências e impacto nos erros públicos.
4. Prove rejeição e caminho de erro; não use somente o mesmo validador defeituoso
   como oráculo dos testes.

Para systems, faça lookup apenas de propriedades próprias ou use `Map`.
Inclua nomes herdados como `toString`, `constructor` e `__proto__` nas regressões.
Para MCP, valide os argumentos recebidos contra `inputSchema`, inclusive opções
desconhecidas, e preserve a distinção entre erro de protocolo e erro de domínio.

## Cenas e compatibilidade

A validacao estrita opt-in ja existe como `validate-scene-strict` na CLI e
`validate_scene_strict` no MCP; consulte `docs/SCENE_STRICT_VALIDATION_REPORT_V1.md`
para sua responsabilidade e confirme o catalogo atual antes de usar argumentos.
Não torne o preflight limitado equivalente a um gate estrito sem contrato explícito.
Cubra campos estruturais ausentes, IDs duplicados e systems desconhecidos conforme
a responsabilidade declarada de cada nível de validação.
Ao validar cenas, execute primeiro o MCP `validate_scene`, conforme `AGENTS.md`.
Se a ferramenta não estiver acessível, registre essa limitação e o fallback utilizado.

## Evidência de saída

Mostre a matriz entrada válida/mutação inválida e resultados runtime/CLI/MCP afetados.
Mantenha versões, fixtures e documentação coerentes; não fortaleça silenciosamente
um contrato V1 permissivo quando a mudança exigir uma versão ou opção explícita.
Feche o pacote autorizado com [close-engine-slice](../close-engine-slice/SKILL.md).
