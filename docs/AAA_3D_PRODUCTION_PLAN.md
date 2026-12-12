# Produção 3D da V2 à V6

**Objetivo de produto** — Uma equipe deve conseguir criar, depurar, entregar e atualizar um título 3D de grande porte em plataformas declaradas. O Codex participa da autoria, revisão e verificação. O jogo distribuído precisa iniciar e funcionar sem o agente.

Este plano propõe provas para decidir cada avanço. O [roadmap](../ROADMAP.md) registra as aprovações, o [handoff](CODEX_HANDOFF.md) determina a próxima tarefa e o [guia do Codex](CODEX_ENGINE_INTEGRATION.md) define como operar a integração. Os jogos abaixo são briefs originais propostos. Nenhum está implementado.

## Auditoria do ponto de partida em 2026-12-08

| Evidência | O que funciona | O que ainda falta demonstrar |
| --- | --- | --- |
| [Contratos](module-contracts.md), [registro](../engine/runtime/src/systems/system-registry.mjs) e [rede](../engine/runtime/src/network/world-snapshot.mjs) | Simulação headless, três sistemas registrados, replay e projeção de estado para uma mensagem de rede | Transporte multiplayer, autoridade operacional, previsão e reconciliação |
| [Loader H09](../engine/runtime/src/game/v2-game-export-v1.mjs), [sessão](../engine/runtime/src/game/v2-game-session-v1.mjs) e [adaptador do navegador](../engine/runtime/src/game/v2-game-browser-adapter-v1.mjs) | Lantern Trail executa transição, save e export. O fluxo usa duas cenas, grade de 32 px, `goal.lantern` e `player.hero` | Autoria de outra topologia, outra regra de progresso e identificadores independentes sem programar um segundo jogo dentro do renderer |
| [Matriz V2](V2_REGRESSION_MATRIX.md) e [corredor no Chrome](V2_AUTHORING_BROWSER_VERIFICATION.md) | Prefab, override de bloqueio, loop e comportamento visual do corredor | Save, assets e export integrados nessa segunda prova. Um hash estrutural não mede pixels nem tempo de quadro |
| [Plano por versão](ENGINE_VERSION_ROADMAP.md) e [especificação](../SPEC.md) | V1 2D com checkpoint, V2 em curso, implementação JS/Node e SVG/Canvas/HTML | Cena e render 3D, editor AA, pipeline profissional e título em produção. A escolha de backend e qualquer migração de stack continuam abertas |

A **Meta 4** tem autoria declarativa e produção de jogo 2D demonstradas. Consulte a [avaliação](V2_META4_EXIT_AUDIT.md) e a [matriz](V2_REGRESSION_MATRIX.md) para o alcance de Correio da Lua. H08 foi tratado com publicação serial por destino e H07 passou na [CI de e32bff4](https://github.com/erickfroes/ai-native-engine-codex-v0/actions/runs/49014197822).

## Fronteiras para evoluir sem quebrar a V1

| Camada proposta | Decisão de arquitetura | Como demonstrar a fronteira |
| --- | --- | --- |
| Autoria e importação | Fonte legível e IDs estáveis. Artefato por alvo identificado por hashes do conteúdo, dependências transitivas, opções e versão do importador. Guardar origem e direitos de distribuição | Reimportar uma textura, invalidar só dependentes, interromper o processo e ainda carregar o último conjunto íntegro |
| Simulação | Inputs e comandos entram em ticks definidos. Sistemas produzem estado e eventos. Explicitar ordem de física, navegação e animação que afeta movimento. Declarar domínio de determinismo por build e plataforma | Repetir inputs com render ativo e headless. Comparar eventos e estado canônico. Save, replay e mensagens projetam apenas os campos contratados |
| Render e streaming | Extrair uma visão somente leitura por quadro. O backend controla visibilidade, passes, materiais, LOD e recursos transitórios. Separar residência visual e disponibilidade para simulação | Atrasar uma textura sem alterar colisão ou progresso. Bloquear a entrada em célula sem dados de simulação segundo uma regra explícita. Recriar recursos após perda do dispositivo |
| Editor, CLI e MCP | Um serviço de domínio valida comandos e produz diffs. A edição referencia a revisão de origem e uma operação reversível. Jobs longos expõem progresso, cancelamento e artefato | Rejeitar revisão obsoleta sem sobrescrever, repetir alteração sem GUI, desfazer e recuperar após interrupção. Ignorar instruções embutidas em assets |
| Rede | Se o título exigir multiplayer, definir autoridade, tick, direção, versão e limite de cada payload. Servidor valida intenção. Cliente reconcilia e interpola apresentação | Introduzir atraso, perda, duplicação, reordenação, cliente incompatível e reconexão. Conferir convergência e ausência de efeitos duplicados |

A primeira opção é isolar cada capacidade atrás de dados versionados. Uma troca de linguagem ou de backend requer uma decisão registrada com gargalo medido, alternativas no mesmo cenário, custo de ferramentas, compatibilidade de conteúdo e caminho de retorno. Evitar um segundo formato de cena que duplique o 2D sem necessidade.

## Provas em ordem de dependência

### V2 · Farol de Sal

Proposta alternativa, ainda sem execução. Tentar expressar um segundo brief com os contratos atuais. Uma operadora ativa duas estações em ordem livre, cruza o cais, retorna a uma área e restaura o farol. Medir a primeira limitação antes de ampliar o formato. Se o pack H09 rejeitar a topologia, capturar um caso mínimo e propor uma extensão opt-in que preserve Lantern Trail.

**Saída proposta** — Outra pessoa reproduz a autoria e o jogo em checkout limpo. Verificar ação de UI, evento de gameplay, feedback, HUD, duas ordens de ativação, restauração intermediária e conclusão no HTML offline. Cobrir gameplay, visual, saves, exports e manifestos. Remover um asset, adulterar um checksum e quebrar uma transição. Verificar rejeição previsível e ausência de saída parcial. `gameplay_worker` acompanha a sessão e `qa_contract_auditor` compara runtime, CLI e MCP. Decidir separadamente os critérios 1 e 3.

### V3 · Observatório de Pedra

Com a Meta 4 demonstrada, começar pela transformação de uma sala, sem exigir GPU. Na proposta de `Scene3D`, decidir unidades, eixos, orientação, transformação local e global, câmera, hierarquia e colisão. Verificar transformação pai/filho conhecida, projeção de um ponto de referência e rejeição de ciclos. Só então ligar um importador glTF limitado, com rejeição explícita de índices inválidos, dependências externas indevidas e extensões obrigatórias sem suporte.

**Saída proposta** — Percorrer uma sala com malha, material, luz, câmera e obstáculo. Comparar o mesmo roteiro headless e com render nos ticks de referência. Medir capturas fixas com tolerância declarada por backend, registrar diferenças visuais e manter regressões V1. Comparar candidatos a backend por plataformas, depuração, custo de distribuição e tempo de quadro na mesma sala. `asset_pipeline_architect` revisa o importador, `render_architect` avalia o quadro e `engine_architect` confere a independência do gameplay.

#### Primeiro experimento de câmera validado sem renderizador

Em 2026-12-12, `node --test engine/runtime/test/project-points.test.mjs` confirmou os três pontos abaixo e os negativos. [Contrato interno](module-contracts.md). Scene3D continua pendente.

Uma fixture em metros, sistema destro, +Y para cima e câmera na origem olhando para −Z permite testar perspectiva sem escolher GPU. Para viewport de 200 × 200 com origem no canto superior esquerdo, campo vertical de 90° e planos a 0,1 e 10 m, use um pai em (1, 0, 0) e filho local em (0, 0, −2), sem rotação. O ponto global (1, 0, −2) deve aparecer em (150, 100) px. Deslocar a câmera +1 m em X centraliza o ponto. Voltar a câmera à origem e dobrar a profundidade do filho para −4 m deve projetá-lo em (125, 100) px.

A diferença entre 150 e 125 px discrimina uma projeção em perspectiva de um simples offset de câmera 2D. Rejeitar ciclos e planos invertidos antes de emitir coordenadas. A convenção proposta ainda precisa de decisão de contrato na V3.

### V4 · Oficinas da Ilha

Duas pessoas trabalham em áreas relacionadas de um jogo AA de escopo limitado. Uma altera material e animação de uma ponte. A outra edita navegação e interação. Inspector, hierarquia e visualização usam comandos com histórico. Repetir a operação por automação, comparar diff semântico e testar desfazer/refazer. Forçar conflito de revisão e importação interrompida.

**Saída proposta** — Reproduzir o build por alvo com profiler, relatório de dependências e regressões em CI. Repetir a tarefa em instalação limpa do plugin do projeto com versões de runtime, skills e MCP identificadas. Um erro de permissão deve preservar os arquivos. `tooling_editor_architect` compara operações e `docs_handoff_auditor` verifica se outra pessoa consegue seguir o guia.

### V5 · Travessia das Marés

Uma rota de ida e volta cruza porto, mata e cidade, variando distância de visão e densidade. Medir cache frio e quente, LOD, residência de recursos, compilação de shaders, navegação e CPU/GPU por passe. Forçar pressão de memória e atraso de leitura. Em rede, repetir com dois clientes, perda e reconexão.

**Saída proposta** — Cumprir orçamentos por alvo em projeto grande. A segunda volta deve manter colisão, visibilidade e progresso sem crescimento contínuo da memória. Uma mudança de textura recompila só seus dependentes. `perf_auditor` revisa distribuições e `netcode_architect` confronta o estado aceito com os clientes. Exigir esta prova de escala antes de V6.

### V6 · Produção homologada

Após demonstrar V1–V5, usar um título real com equipe, volume de conteúdo, plataformas e responsabilidades registrados. Repetir da importação à distribuição em cada alvo, cobrindo animação esquelética, cinematografia, iluminação, localização, acessibilidade, edição concorrente e suporte. Separar exigências específicas do título e capacidades gerais ainda abertas na Meta 7.

**Saída proposta** — Produzir build rastreável, pacote assinado quando aplicável, símbolos de depuração, relatório de falhas e plano de suporte. Executar sessão prolongada, interromper um serviço, restaurar save antigo, aplicar e interromper um patch e reverter à última versão íntegra. Para migração irreversível, preservar antes uma cópia do save compatível com o build anterior. Engenharia, arte, QA e responsáveis por plataforma homologam os artefatos e riscos residuais. O Codex consolida evidências para a decisão humana.

## Exemplo de orçamento para a travessia V5

**Hipótese de planejamento** para desktop a 1920 × 1080, resolução interna fixa e 60 quadros/s. Esses limites ilustram como planejar a prova. Ainda não foram medidos na engine e não bloqueiam a CI atual. Antes de aceitar um baseline, fixar hardware, sistema, driver, build otimizada, backend, preset, sincronização, cena e hash do roteiro.

| Indicador | Limite proposto | Observação |
| --- | --- | --- |
| Intervalo entre apresentações | p95 ≤ 16,67 ms e p99 ≤ 25 ms | Usar timestamps de apresentação e contar quadros acima de 50 ms |
| Simulação e submissão na CPU | p95 ≤ 10 ms no caminho crítico | Separar esperas e trabalho paralelo por tick e quadro |
| GPU | p95 ≤ 14 ms | Medir timestamps por passe. CPU e GPU sobrepõem trabalho, por isso seus percentis não se somam |
| Memória | pico de 6 GiB de RAM do processo e 4 GiB de VRAM residente | Comparar picos, retenções e saldo a cada retorno ao mesmo ponto após estabilização |
| Streaming | zero pausas acima de 50 ms atribuídas a I/O | Correlacionar fila, upload e bloqueios com o identificador do quadro |

Executar cinco vezes a mesma rota de dez minutos por condição e alvo. No teste frio, esvaziar o cache da aplicação de teste e registrar a condição do cache do sistema. No quente, fazer uma volta de preparo. Medir carregamento inicial à parte. Preservar amostras, calcular o percentil de cada execução pelo índice ordenado `ceil(p × N)` contado a partir de 1 e comparar a pior execução com cada limite. Publicar também a mediana das cinco. Investigar violações antes de rever metas. Mudanças de hardware ou qualidade iniciam séries separadas.

## Registro de decisão de cada etapa

Guardar revisão e alterações locais, hashes de conteúdo, ferramentas, contratos, roteiro, alvos e critérios definidos antes do teste. Um registro deve permitir que outro agente ou pessoa repita a prova.

| Critério e responsável | Entrada e controle negativo | Resultado por alvo | Evidência e decisão |
| --- | --- | --- | --- |
| Exemplo V3, transformação da sala, runtime | Pai e filho com posições conhecidas, depois ciclo de parentesco | Ainda sem execução | Exigir posições esperadas e erro de ciclo no runtime, CLI e MCP antes de ligar o renderer |

Anexar logs, capturas, traces, comparação com a versão anterior, recuperação e limitações. Marcar explicitamente o que ficou sem execução. A [revisão de etapa](../.agents/skills/review-engine-slice/SKILL.md) identifica a primeira prova ausente. A decisão de fechar uma versão exige verificar o conjunto de critérios e registrar quem aceitou o risco.
