---
name: trainrank-visual-3d
description: Evoluir o visual RailTwinVisual existente em TypeScript e Three.js com quatro abas, DataView e seleção Power BI.
---
# Integração 3D
Preservar o visual existente, inclusive GUID e apiVersion do `RailTwin3D/railTwinVisual/pbiviz.json`. Inspecionar `RailTwin3D/railTwinVisual/src/visual.ts`, `capabilities.json`, `package.json` e `tsconfig.json`. Versões já utilizadas: pbiviz 7.2.2, Three.js e @types/three 0.187.0. Importação que funcionou: `three/examples/jsm/controls/OrbitControls.js`. Não reinstalar dependências sem necessidade. Preservar construção procedural, quatro grupos V001–V004, engates, trilhos, OrbitControls, Raycaster e limpeza de recursos.

## Contrato de dados
Adaptar capabilities.json de teste para dataViewMappings categórico: role Grouping `vagao` para ID_Vagao; roles Measure separados para temperatura, disponibilidade, horas, quilometragem, falhas, energia, custo, status, dataReferencia, ultimaManutencao, proximaManutencao, com nomes de exibição claros. Validar contra schema da API instalada; usar condições e redução adequadas. Usar campo categórico real, não Primeiro Componente. Vincular medidas DAX aos roles no Desktop. Não depender da ordem das medidas: localizar colunas por source.roles. Aceitar dados ausentes, zero, strings, datas e contexto vazio. Manter o modelo visível com aviso quando não houver dados, se o host permitir; não presumir que supportsEmptyDataView garante execução sem campos.

No update(), criar mapa por ID_Vagao usando categorias e valores da mesma posição. Construir SelectionId com host.createSelectionIdBuilder().withCategory(categoria, indice).createSelectionId(). Guardar identidades atualizadas. Exibir valores das medidas e formatos compatíveis, preservando zero e tratando nulos como “Sem dados”. Não gerar números aleatórios ou substituir medidas por constantes. Não somar ou agregar KPIs no TS.

## Abas e cliques
Criar quatro abas internas V001, V002, V003 e V004. O modelo permanece visível. Seleção inicial pode ser nenhuma (visão geral) ou primeira aba, sem aplicar filtro automático ao carregar. Ao clicar na aba ou no vagão pelo raycaster, chamar uma mesma função de seleção, destacar grupo correto, ativar aba e preencher painel com dados do mapa. Manter IDs estáveis. Se modo componente estiver presente, localizar o vagão ancestral para as métricas por carro e informar que não existem dados específicos por peça. Engates sem correspondência devem indicar ausência de dados, sem selecionar carro arbitrário.

Criar SelectionManager via host.createSelectionManager(); ao selecionar carro com identidade disponível, usar select(selectionId, false), e clear() ao limpar. Evitar ciclos de atualização e não chamar select() dentro de update(). Tratar rejeições e filtros externos; distinguir seleção local de filtros recebidos. Preservar abas dos quatro carros, indicando indisponibilidade quando o filtro remover dados. Clique vazio limpa seleção; arrastar/zoom não seleciona. Botão restaurar câmera preserva seleção. Usar realce por contorno ou emissive moderado, não apagar todos os detalhes do trem. Status deve permanecer distinguível da seleção por cor e texto.

## Robustez
Usar DOM com textContent, eventos removíveis, controles com dispose(), descarte de geometrias e materiais, liberar renderer e remover canvas/painel no destroy(). Renderizar em update e mudança de câmera. Sem loops desnecessários. Tratar falhas WebGL com mensagem. Não usar dependências externas via CDN. Implementar getFormattingModel/serviço de rendering events se compatível com API e necessário; não inventar recursos.

## Build
Incrementar versão do visual sem mudar GUID; executar `pbiviz package` em `RailTwin3D/railTwinVisual` e conferir arquivo novo em `RailTwin3D/railTwinVisual/dist`. Aviso pwsh/certificado já ocorreu sem impedir builds locais; distinguir de falha real de compilação. Não contornar políticas de segurança. Importar no Desktop e vincular roles; testar antes de prosseguir.
