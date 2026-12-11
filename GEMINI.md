# TrainRank — RailTwin 3D no Power BI

## Contexto e objetivo
Projeto educacional de monitoramento ferroviário com quatro carros V001–V004 da composição TRAIN001. O modelo 3D existente foi desenvolvido em TypeScript e Three.js, com geometrias procedurais, OrbitControls e Raycasting, empacotado via pbiviz. O nome do projeto é TrainRank; preserve a identidade do visual RailTwinVisual/RailTwin 3D e seu GUID existente.

Estrutura do workspace: raiz do repositório, com código-fonte em `RailTwin3D/railTwinVisual`, documentação em `docs`, skills em `.agents/skills` e base em `data`. Base: `data/RailTwin3D_Base_Ficticia.xlsx`, planilha Operacao, 1.460 registros, 16 colunas, 365 dias de 2025 para cada carro. Todos os dados são fictícios. Nenhuma ligação com sistemas operacionais reais.

## Fluxo obrigatório
1. Inspecionar ambiente, arquivos e ferramentas disponíveis; localizar o projeto TypeScript existente e o PBIP antes de escrever. Se estiverem fora da raiz, solicitar localização/autorização; não criar outro visual do zero nem presumir caminhos MCP.
2. Importar Operacao no Power BI e conferir tipos e granularidade.
3. Criar e validar medidas pelo Modeling MCP; salvar no Desktop e confirmar persistência.
4. Adaptar capabilities.json e visual.ts mantendo geometria, câmera, controles, seleção e GUID. Criar quatro abas internas V001–V004 sincronizadas com cliques no trem. Dados chegam pelo DataView; cálculos ficam no DAX.
5. Empacotar com `pbiviz package`, incrementar versão, importar no Desktop e testar com campos vinculados.
6. Usar Unified MCP para visuais nativos e layout do relatório PBIP/PBIR, se disponível. Testar filtros cruzados, salvar PBIX e documentar.

## Regras de execução
- Trabalhar por etapa, relatar resultado real e aguardar autorização antes da próxima; não pedir confirmação para cada operação já autorizada na etapa.
- Ler a skill correspondente antes de agir. Não inventar chamadas MCP, campos, caminhos ou resultados.
- Preservar Excel, arquivos originais e modelo 3D funcional. Criar backups antes de alterações; manter checkpoints fora do versionamento.
- Não editar o PBIR enquanto Desktop puder sobrescrever alterações externas. Confirmar raízes autorizadas e modo safe-write. Não alterar configuração global MCP sem autorização.
- Usar dados do modelo, sem ler Excel pelo navegador, sem fetch/CDN, sem segredos no código. Não depender de Blender, GLB ou AppSource.
- Não confundir compilação, validação estrutural e teste visual. Não declarar interatividade funcional sem teste no Desktop.
- Identidade visual: fundo #121212, painéis #242424, texto #FFFFFF, secundário #B3B3B3, seleção #FFCC00. Status: verde #22C55E, atenção #FFCC00, manutenção #EF4444; sem dados #808080. Usar indicação textual além da cor. Aviso visível de dados fictícios.

## Skills
- trainrank-analise-dados
- trainrank-dax-powerbi
- trainrank-visual-3d
- trainrank-visualizacao
- trainrank-pbir-unified
- trainrank-testes
