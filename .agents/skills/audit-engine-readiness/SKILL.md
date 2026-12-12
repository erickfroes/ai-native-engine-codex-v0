---
name: audit-engine-readiness
description: Auditar capacidades e gates de roadmap com evidencias do checkout, em modo somente leitura. Use para localizar o menor gap; nao para editar handoff ou declarar release automaticamente.
---

# Auditar prontidao sem promover gates

Leia o criterio solicitado em `ROADMAP.md` e `docs/ENGINE_VERSION_ROADMAP.md`,
as capacidades em `docs/module-contracts.md` e a prioridade vigente em
`docs/CODEX_HANDOFF.md`. `SPEC.md` e parcialmente aspiracional; uma capacidade
citada nela pode nao existir no runtime.

Mapeie criterio -> contrato/interface -> fixture/teste -> resultado observado ->
limite -> menor evidencia faltante. Use paths presentes no checkout e confira
comandos reais; docs e nomes de arquivos nao provam integracao. Separe capacidades
report-only, preview local e runtime operacional, incluindo save browser-local
versus save canonico e cue sintetizado versus playback de asset.

Testes estrutural/hash, VM/mock e navegador real comprovam propriedades distintas.
`docs/V2_REGRESSION_MATRIX.md` delimita seus baselines; nao generalize a cobertura
de um exemplo para producao V2 inteira. Se executar uma verificacao segura,
registre comando/resultado atual; evidencias historicas permanecem historicas.
Validacao de cena usa MCP conforme `AGENTS.md`.

Para CI, `.github/workflows/ci.yml` e gates locais demonstram configuracao e
execucao local, nao runner hospedado. So afirme CI hospedado com run/check
observado para a revisao pertinente; nao publique/push para obter essa prova.

## Entregar o veredito

Apresente achados primeiro quando o usuario pedir review. Use `Resumo` e
`Checklist` com fechado/parcial/aberto sustentados por evidencias e a proxima
verificacao minima proposta. Nao edite docs, atualize baselines, crie features
ou invoque fechamento mutante durante uma auditoria somente leitura.

Uma proposta de continuidade pode mencionar
[continue-engine-slice](../continue-engine-slice/SKILL.md) como convite para um
pedido posterior autorizado; ela nao executa o recorte nem muda a meta atual.
