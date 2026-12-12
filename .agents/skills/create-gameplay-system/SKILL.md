---
name: create-gameplay-system
description: Implementar uma mecanica ECS que exige novo system ou processador de estado. Nao use para compor prefabs com mecanicas existentes, importar assets ou mudar apenas render.
---

# Implementar uma mecanica ECS

Defina acao, estado inicial e resultado observavel. Se os contratos atuais ja
satisfizerem o brief por composicao, use
[author-prefab-gameplay](../author-prefab-gameplay/SKILL.md) em vez de criar system.
Consulte `docs/module-contracts.md` e o roadmap para o limite do recorte autorizado.

## Escolher o consumidor real

O loop headless usa `engine/runtime/src/systems/system-registry.mjs`; a simulacao
opt-in de estado tem processadores em `engine/runtime/src/state/`. Mapeie quem
deve consumir a mecanica antes de implementar: registrar um nome no catalogo nao
faz o renderer, a simulacao ou o browser executar esse comportamento.

Reutilize componentes simples ou defina contrato serializavel e schema antes de
adicionar campos. Implemente comportamento no modulo de systems/processadores
correspondente, nunca no componente ou no backend grafico. Preserve ordem,
defaults e deltas dos fluxos existentes sem opt-in.

## Demonstrar o efeito

Use MCP `validate_scene` na cena base antes de editar e `validate_scene_strict`
depois. Crie fixture pequena e teste antes/depois na interface que executa a
mecanica, incluindo um negativo de entrada ou estado vizinho. Prove o efeito
nos dados, nao somente a presenca do system. Se CLI/MCP forem superfices do
contrato, mantenha argumentos, report e erros equivalentes.

Para alegar comportamento jogavel no HTML, verifique o consumidor real com
[verify-browser-runtime](../verify-browser-runtime/SKILL.md). Nao copie gameplay
para um preview sem contrato proprio. Feche o pacote autorizado com
[close-engine-slice](../close-engine-slice/SKILL.md).
