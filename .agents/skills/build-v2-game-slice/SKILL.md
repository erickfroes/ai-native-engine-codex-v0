---
name: build-v2-game-slice
description: Planejar ou implementar um jogo V2 pequeno com gameplay, transicao, save/load e export integrados. Use para fluxo operacional autorizado; nao para manifesto report-only ou 3D.
---

# Construir uma evidência integrada de V2

Os caminhos abaixo são relativos à raiz deste repositório.
Leia os gates atuais em `ROADMAP.md`, `docs/ENGINE_VERSION_ROADMAP.md` e
`docs/ENGINE_HARDENING_PLAN.md` antes de escolher o próximo slice.
Use `docs/STATUS.md` para capacidades atuais; `docs/V2_GAP_AUDIT.md` e historico.

## Escolher uma fatia executável

Parta de um jogo pequeno e um fluxo concreto:
iniciar → jogar → trocar cena → salvar → carregar → exportar.
Não prometa entregar o fluxo inteiro quando o pacote autorizado cobre uma etapa.
Mapeie cada etapa para uma interface real e classifique sua evidência como
report-only, preview local ou runtime integrado.
Reports de transição/composição não equivalem a uma transição operacional.
Save local do browser não equivale automaticamente ao save canônico do engine.

Para adaptar o jogo existente, consulte `docs/V2_INTEGRATED_GAME_H09.md` e
`docs/V2_LANTERN_TRAIL_ADAPTATION_GUIDE.md` antes de definir outra interface.
Altere objetivo/saida e seus marcadores juntos; o loader verifica alinhamento.
Uma cena/prefab independente nao passa a integrar o pack H09 automaticamente.

Se um gate prioritário de integridade ou contratos estiver pendente, trabalhe no
menor desbloqueio autorizado ou apresente o plano com a dependência explícita.
Não ignore o gate apenas porque uma demo isolada funciona.

## Implementar

1. Escolha uma cena/template existente como base e descreva a ação do jogador,
   a mudança de estado e o resultado observável de uma etapa.
2. Identifique contratos reutilizáveis em `docs/module-contracts.md`; defina
   explicitamente qualquer interface ausente antes de conectar consumidores.
3. Para nova mecânica ECS, use [create-gameplay-system](../create-gameplay-system/SKILL.md).
4. Valide a cena via MCP `validate_scene` antes de editar e mantenha fixtures mínimas
   para estado inicial, etapa executada e restauração quando aplicável.
5. Faça o sistema avançar pela interface pública escolhida, sem esconder gameplay
   no renderer ou depender de uma ferramenta exclusivamente gráfica.

Preserve V1 e previews opt-in. Não habilite input de UI ou áudio em exports passivos
como efeito colateral da integração; isso exige escopo e contrato próprios.
Confirme recursos reais antes de escrever comandos, flags ou tools no workflow.

## Demonstrar a integração

- Faça uma sequência reproduzível percorrer as etapas implementadas e registre
  estado antes/depois, inclusive o que deve sobreviver a save/load.
- Use [verify-browser-runtime](../verify-browser-runtime/SKILL.md) para etapas interativas no navegador.
- Exercite o HTML exportado separadamente do preview e registre dependências
  externas ou limitações de portabilidade ainda presentes.
- Preserve os gates do roadmap: uma fixture parcial não fecha a V2 inteira.

Feche a etapa autorizada com [close-engine-slice](../close-engine-slice/SKILL.md) e mantenha a próxima
lacuna de integração explícita na linha de continuidade.
