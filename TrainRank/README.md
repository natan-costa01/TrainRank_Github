# TrainRank | RailTwin 3D

Central de monitoramento ferroviário com Power BI e um visual 3D personalizado desenvolvido em TypeScript e Three.js. Projeto educacional de **Natan Silva da Costa**, com dados integralmente fictícios e sem conexão com sistemas ferroviários reais.

[**Acessar dashboard publicado**](https://app.powerbi.com/view?r=eyJrIjoiYTZjMjVmMjEtY2IxNi00ODNhLTg5NGMtMmE5ZTQ4NjAyYjE1IiwidCI6ImIxMDUxYzRiLTNiOTQtNDFhYi05NDQxLWU3M2E3MjM0MmZkZCJ9) · [Documentação técnica (PDF)](docs/TrainRank_Documentacao_Tecnica.pdf) · [Visual personalizado (.pbiviz)](release/RailTwin3D_1.0.0.12.pbiviz)

## Demonstração

![Dashboard durante o desenvolvimento](img/dashboard.png)

![Seleção e painel refinado do vagão](img/selecao_vagao.png)

As imagens registram etapas do desenvolvimento, não necessariamente o acabamento final publicado.

## Funcionalidades

- Composição TRAIN001 com quatro vagões, geometria procedural, trilhos e componentes.
- Rotação, zoom, deslocamento e seleção por Raycasting.
- Quatro abas sincronizadas com o modelo 3D.
- Indicadores recebidos via DataView e filtros cruzados via SelectionManager.
- Status por vagão na última data do contexto e tratamento de ausência de dados.
- Dashboard com cartões, gráficos comparativos e séries temporais.

## Arquitetura

`Excel → Power Query → modelo semântico / DAX → DataView → TypeScript / Three.js → Power BI`

Tecnologias: Power BI Desktop, DAX, Power Query M, PBIP/PBIR, TMDL, TypeScript, Three.js, Node.js, Power BI Visuals API 5.11.1 e pbiviz. Antigravity e servidores Modeling/Unified MCP foram utilizados no desenvolvimento; não são requisitos para abrir o relatório.

## Dados

A planilha Operacao contém 1.460 registros, 16 colunas e quatro vagões (V001–V004), com observações diárias de janeiro a dezembro de 2025.

| Indicador geral | Resultado |
|---|---:|
| Vagões | 4 |
| Temperatura média | 53,93 °C |
| Utilização simulada | 69,59% |
| Falhas | 559 |
| Custo de manutenção | R$ 214.166,24 |
| Energia | 2.152.054,58 kWh |
| Quilometragem acumulada dos carros | 781.241,7 carro-km |

A disponibilidade é uma aproximação de utilização (horas operadas / 24), não disponibilidade técnica oficial. Horas e quilometragens somadas são referentes aos carros, não à distância física da composição.

## Como executar

1. Extraia ou clone o repositório. Instale o Power BI Desktop compatível com PBIP/PBIR.
2. Abra `powerbi/TrainRank.pbip`. O cache local foi excluído; pode ser necessário atualizar os dados.
3. Em **Transformar dados**, na consulta Operacao, altere a etapa Fonte para apontar para o arquivo `data/RailTwin3D_Base_Ficticia.xlsx` no seu computador. A cópia distribuída utiliza o caminho de exemplo `C:\TrainRank\data\RailTwin3D_Base_Ficticia.xlsx`.
4. Feche e aplique, atualize o relatório e salve. Se necessário, importe o pacote da pasta `release` e vincule a categoria ID_Vagao e as 11 medidas correspondentes descritas na documentação.

### Compilar o visual

No terminal, com Node.js e npm instalados:

```bash
cd RailTwin3D/railTwinVisual
npm ci
npx tsc --noEmit
npx --yes --package powerbi-visuals-tools@7.2.2 pbiviz package
```

O pacote gerado fica em `dist/`. A versão distribuída é 1.0.0.12. Preserve o GUID para atualizar o visual existente.

## Organização

| Pasta | Conteúdo |
|---|---|
| `data/` | Base fictícia |
| `docs/` | Documentação técnica |
| `img/` | Evidências visuais |
| `powerbi/` | Relatório e modelo semântico |
| `RailTwin3D/railTwinVisual/` | Código-fonte e configurações |
| `release/` | Pacote compilado |
| `.agents/skills/` | Instruções de desenvolvimento assistido |

## Validação e limitações

Durante o desenvolvimento foram validados indicadores DAX, renderização, seleção de vagão, atualização dos indicadores e filtros cruzados, incluindo limpeza da seleção. Nem todos os cenários de filtro e status foram demonstrados. A cópia preparada para GitHub não foi reaberta no Power BI Desktop após a troca do caminho da planilha e a remoção dos caches. O relatório publicado é independente dessa cópia.
