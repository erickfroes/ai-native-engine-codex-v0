---
name: preserve-engine-state
description: Investigar perda de campos ou nao determinismo em snapshot, JSON canonico, checksum, save/load e replay. Use para integridade de estado; nao para nova mecanica ou formato de save.
---

# Preservar integridade do estado

Trabalhe sobre uma falha reproduzível de preservação ou determinismo.
Os caminhos abaixo são relativos à raiz deste repositório.
Consulte `docs/ENGINE_HARDENING_PLAN.md` para a prioridade e o gate vigente.

## Investigar

- Comece em `engine/runtime/src/save/canonical-json.mjs` e siga os consumidores
  de cópia, snapshot, checksum e replay envolvidos na falha.
- Use `engine/runtime/src/save/state-snapshot-save.mjs` quando houver persistência.
- Capture entrada, saída e hash antes da mudança. Separe dado ausente de mera
  diferença na ordem de serialização.
- Crie chaves próprias especiais via `JSON.parse`, incluindo `__proto__`.
  Um literal de objeto com essa chave pode mudar o protótipo e invalidar o teste.
- Inspecione também `constructor` e `prototype` quando atravessarem a mesma cópia.
  A preservação de dados JSON não deve ativar setters ou alterar protótipos.

## Corrigir e provar

1. Defina a invariável violada: toda chave própria JSON aceita precisa sobreviver
   à cópia e ao round-trip, ou ser recusada explicitamente pelo contrato.
2. Faça a menor correção no ponto compartilhado responsável pela perda.
3. Acrescente regressão que falhe antes da correção e compare conteúdo próprio,
   snapshot e checksum, incluindo payloads que diferem apenas na chave perdida.
4. Verifique que objetos e protótipos externos não foram modificados.
5. Exercite save/load ou replay somente quando forem consumidores afetados.

Preserve hashes e fixtures existentes para entradas antes preservadas corretamente.
Para payloads anteriormente corrompidos, registre o efeito da correção no hash e
na compatibilidade; não atualize baselines indiscriminadamente para deixar verde.
Compare o resultado por runtime, CLI e MCP quando a falha atravessar essas interfaces.

## Limites

- Não mude o formato ou a versão de save implicitamente.
- Atomicidade de payload/envelope e ordenação dependente de locale são hipóteses
  separadas: investigar apenas quando estiverem no pacote autorizado.
- Não prometa recuperar conteúdo que já foi descartado de um save antigo.
- Uma suíte verde sem reproduzir a perda original não comprova a correção.

## Evidência de saída

Registre o caso mínimo, a invariável preservada, hashes afetados e testes executados.
No fechamento de um slice autorizado, use [close-engine-slice](../close-engine-slice/SKILL.md).
