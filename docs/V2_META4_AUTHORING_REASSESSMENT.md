# Reavaliacao focal do criterio de autoria da Meta 4

Reavaliacao de 2026-09-27 do segundo criterio de saida em `ROADMAP.md`: "Codex consegue gerar cenas/prefabs/mecanicas usando skills e MCP". Esta nota usa a [prova de prefab e Movement Blocking v1](V2_CODEX_PREFAB_AUTHORING_PROOF.md) como evidencia posterior a [auditoria original](V2_META4_EXIT_AUDIT.md). O veredito e **parcial; criterio ainda aberto**.

| Parte do criterio | Evidencia observada | Limite |
| --- | --- | --- |
| Cena e prefab | Codex criou `scenes/codex-authoring-proof/proof.scene.json` e um prefab local com `transform`, `visual.sprite` e `collision.bounds`; `validate:scenes` incluiu a cena (11/11). | Uma composicao derivada do template top-down; nao demonstra repeticao a partir de outro brief. |
| MCP | `validate_scene`, `validate_prefab`, `validate_scene_strict`, `inspect_prefab_usage_v2` e `inspect_movement_blocking` foram exercitados. O teste focado compara reports MCP e CLI. | As tools validam, inspecionam ou executam; nenhuma tool do catalogo cria/edita Scene Document ou prefab. O criterio nao exige explicitamente que a **escrita** seja feita por MCP. |
| Mecanica | `Movement Blocking v1` bloqueia direita no tile `map.room.tile.2.3` e permite baixo; o loop opt-in distingue delta `0` de `1`. | A regra ja existia no template. A prova nao mostra Codex autorando uma mudanca comportamental a partir de um novo pedido. O loop nao persiste a posicao canonica da entidade. |
| Skills | `AGENTS.md` e `close-engine-slice` orientaram validacao e fechamento. | `close-engine-slice` nao e workflow de autoria de gameplay; `create-gameplay-system` nao foi exercitada nesta prova. |
| Apresentacao | Browser Demo com blocking/HUD foi gerada, e seus metadados foram inspecionados. | A interacao desta fixture no navegador real nao foi verificada. Nao converter HTML gerado em evidencia de input/canvas. |

## Interpretacao de aceite

"Usando skills e MCP" admite Codex autorar arquivos no repositorio e usar MCP para validar, inspecionar e executar o resultado. Nao cria, por si, requisito de uma tool MCP de escrita. `ROADMAP.md` ja trata operacoes de authoring CLI/MCP como trabalho separado de editor-lite/tooling. Tambem nao exige integrar toda cena autorada ao pack H09: esse pack possui sessao/grid e contrato proprio; sua generalizacao pertence ao criterio de producao do jogo, nao a esta prova de capacidade de autoria.

Para demonstrar **geracao de mecanica**, basta uma composicao nova de capacidades existentes se ela mudar de modo verificavel o comportamento de jogo a partir de um brief independente. Um novo system do engine so deve ser criado se o comportamento pedido nao puder ser expresso pelos contratos atuais. A prova atual copiou a geometria do template e, portanto, ainda nao satisfaz esse ponto. Uma skill deve orientar a autoria propriamente dita, nao apenas o fechamento.

## Gate recomendado nesta reavaliacao (fechado depois)

**Prova Codex-first de autoria repetivel v1:** entregar um segundo brief pequeno, independente da fixture atual; escolher uma skill de autoria aplicavel ou criar uma skill local curta quando as existentes nao cobrirem a composicao, avaliando sua selecao; produzir cena e prefab novos por arquivo; alterar uma regra observavel de gameplay com os contratos atuais; validar por MCP `validate_prefab`, `validate_scene_strict` e `inspect_prefab_usage_v2`; comparar antes/depois da mecanica por `inspect_movement_blocking` e execucao do loop, com um negativo ligado aos artefatos autorados. Se o resultado reivindicar interacao visual, verificar o HTML no navegador real por superficie permitida e registrar isso separadamente. O gate deve partir do brief, nao apenas copiar o report esperado para um teste.

Depois desse segundo exercicio, reavaliar o criterio 2 sem presumir que o sucesso fecha os criterios 1 e 3. Escrita MCP, editor-lite e integracao da fixture no H09 nao sao pre-requisitos automaticos deste gate; so devem virar contrato se um uso real os exigir. H07 hospedado segue pendente de push/PR.

**Evidencia posterior:** a [prova repetivel do corredor](V2_REPEATABLE_AUTHORING_PROOF.md) executou o segundo brief com skill de autoria selecionada independentemente, cena/prefab novos, override que muda blocking, MCP/CLI/loop e negativo de remocao do override. O segundo criterio foi fechado no escopo declarativo; os criterios 1 e 3 e a Meta 4 seguem abertos. O veredito parcial acima descreve o checkpoint anterior a essa prova.
