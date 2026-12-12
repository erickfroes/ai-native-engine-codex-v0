---
name: author-prefab-gameplay
description: Compor cenas 2D com entity.prefab e mecanicas existentes, provando o efeito por reports e execucao. Use para autoria declarativa; nao para novo system ou integracao H09.
---

# Autorar uma composicao de prefab e gameplay

Parta do comportamento pedido pelo usuario. Registre estado inicial, acao e resultado observavel antes de escolher cena, prefab ou teste. Consulte `docs/PREFAB_SYSTEM_V1.md` e o contrato da mecanica escolhida; mantenha a cena pequena e carregue-a por path, pois prefabs nao sao resolvidos automaticamente em objetos de cena em memoria.

Use arquivos `.prefab.json` relativos e seguros. Coloque no prefab os componentes reutilizaveis; deixe na entidade da cena apenas a identidade e os overrides necessarios. O override substitui o componente inteiro por `kind`, inclusive `fields`: declare todos os campos obrigatorios. Nao crie componente, system ou formato novo se uma composicao dos contratos atuais satisfizer o brief.

Antes de editar uma cena base, use MCP `validate_scene`. Depois, valide o prefab e cada cena por MCP `validate_prefab` e `validate_scene_strict`; use `inspect_prefab_usage_v2` para conferir origem e overrides. Inspecione a mecanica pela tool MCP correspondente e execute a superficie que a consome. Compare o resultado com o comportamento especificado, incluindo um caso negativo ligado ao artefato autorado. Se reivindicar interacao no browser, verifique-a em navegador real; HTML gerado ou metadados isolados nao bastam.

Registre comandos, resultados e limites no doc curto do slice. Separe esta autoria do pack/sessao H09 ate existir contrato explicito de integracao. Use `close-engine-slice` para os gates finais e a continuidade do handoff.
