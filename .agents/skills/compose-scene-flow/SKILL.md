---
name: compose-scene-flow
description: Compor cenas por manifesto externo e inspecionar endpoints com CLI/MCP. Use para Scene Composition/Transition report-only; nao para transicao operacional de gameplay.
---

# Compor e inspecionar um conjunto de cenas

Use `docs/SCENE_COMPOSITION_MANIFEST_V1.md` para o manifesto externo e
`docs/SCENE_TRANSITION_V1.md` para um par explicito de endpoints. Estas interfaces
produzem diagnosticos, nao navegacao runtime. Se o pedido exigir troca operacional
de cena, encaminhe a [build-v2-game-slice](../build-v2-game-slice/SKILL.md) e
delimite o contrato autorizado em vez de prometer que o manifesto executa o fluxo.

## Autorar o manifesto minimo

Valide as cenas base por MCP `validate_scene` antes de editar. Declare refs
estaveis e unicas em `scenes`; `entryScene` aponta para ref, nao para path.
Paths `.scene.json` sao relativos ao diretorio do manifesto e contidos nele;
nao use traversal, URL, absoluto/UNC ou glob. Refs distintas nao podem resolver
para o mesmo path. Prefabs continuam sujeitos a resolucao segura por path.

Use `inspect_scene_composition({ path })` e a CLI `inspect-scene-composition`
para validar manifesto e todas as cenas, inclusive endpoints nao escolhidos
como entrada. Para um par solicitado, `inspect_scene_transition({ fromPath,
toPath })` e `inspect-scene-transition` preservam issues por endpoint; consulte
o contrato antes de tratar um warning de endpoints iguais como erro.

Cubra entry inexistente ou endpoint invalido junto do caso positivo; compare
reports e schemas em `docs/schemas/scene-composition-manifest-report-v1.schema.json`
e `docs/schemas/scene-transition-report-v1.schema.json`. Nao duplique cena/ref no
Scene Document nem introduza carry-over, trigger ou grafo implicito.

Registre conjunto, entrada, issues e limites report-only. Feche a autoria
autorizada com [close-engine-slice](../close-engine-slice/SKILL.md), sem marcar
integracao de gameplay ou save cross-scene como demonstrados por este report.
