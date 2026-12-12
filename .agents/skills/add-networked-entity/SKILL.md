---
name: add-networked-entity
description: Evoluir entidades replicadas, mensagens e snapshots de rede versionados. Use para contratos de replicacao; nao para snapshot local nem para presumir transporte multiplayer existente.
---

# Evoluir o contrato de replicacao

O runtime oferece `world.snapshot` e replay deterministico, nao transporte
multiplayer ou servidor autoritativo operacional. Confira `docs/module-contracts.md`
e `ROADMAP.md`. Se o pedido exigir sincronizacao real, delimite primeiro o novo
contrato e o gate autorizado; snapshot valido nao prova cliente/servidor rodando.

Defina authority pretendida e quais componentes sao replicados/locais. Ao alterar
uma mensagem, mantenha `opcode`, `version`, `direction`, `reliability` e `payload`
explicitos conforme `schemas/net_message.schema.json`; documente incompatibilidade
antes de mudar um protocolo existente.

Use MCP `validate_scene` antes de editar a cena base e validacao estrita depois.
Confira a exigencia de `networking.replication` para componentes replicados.
Inspecione `engine/runtime/src/network/world-snapshot.mjs` e teste apenas os
consumidores afetados. IDs usam ordenacao ordinal; nao introduza `localeCompare`
nem side effects de rede no renderer/UI.

Compare snapshots e `run-replay`/`run_replay` com ticks/seed iguais; cubra dados
replicados, exclusao de componentes locais e schema da mensagem. Use
`emit_world_snapshot` quando conectado para conferir paridade. Simulacao
cliente/servidor entra apenas quando houver implementacao e escopo para ela;
nao invente uma tool para satisfazer esta skill.

Registre bytes/hashes, direcao e limites observados; feche a entrega autorizada
com [close-engine-slice](../close-engine-slice/SKILL.md).
