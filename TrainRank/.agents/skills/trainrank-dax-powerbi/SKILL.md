---
name: trainrank-dax-powerbi
description: Criar e validar medidas DAX ferroviárias por carro e composição com Modeling MCP.
---
# Medidas DAX
Conectar à instância correta do Desktop, listar tabelas, colunas e medidas; confirmar `Operacao`. Criar somente medidas ausentes, em ordem de dependência. Adaptar referências ao nome real, sem alterar significado.

```dax
Total de Vagões = DISTINCTCOUNT(Operacao[ID_Vagao])
Temperatura Média = AVERAGE(Operacao[Temperatura])
Disponibilidade Média = AVERAGE(Operacao[Disponibilidade])
Total de Horas = SUM(Operacao[Horas_Operacao])
Total de Quilometragem = SUM(Operacao[Quilometragem])
Total de Falhas = SUM(Operacao[Falhas_Registradas])
Total de Energia = SUM(Operacao[Consumo_Energia_kWh])
Total de Custo = SUM(Operacao[Custo_Manutencao])
Última Data = MAX(Operacao[Data_Referencia])
Status na Última Data =
VAR DataFinal = [Última Data]
RETURN CALCULATE(SELECTEDVALUE(Operacao[Status], "Múltiplos"), Operacao[Data_Referencia] = DataFinal)
Última Manutenção =
VAR DataFinal = [Última Data]
RETURN CALCULATE(MAX(Operacao[Ultima_Manutencao]), Operacao[Data_Referencia] = DataFinal)
Próxima Manutenção =
VAR DataFinal = [Última Data]
RETURN CALCULATE(MIN(Operacao[Proxima_Manutencao]), Operacao[Data_Referencia] = DataFinal)
```
Cada definição é uma medida separada. Formatar disponibilidade como 0,00%, sem multiplicar por 100; custos em BRL, contagens inteiras, datas dd/MM/yyyy, demais números com 1–2 casas. A disponibilidade simulada é fração do dia operada, não KPI ferroviário oficial. Quilometragem e horas gerais são carro-km e carro-horas (não distância física da composição).

Status e datas de manutenção devem ser apresentados por carro no contexto filtrado; não interpretar "Múltiplos" como status real da composição. Indicadores gerais nativos podem usar as mesmas medidas no contexto de todos os carros. Se um card interno de total geral for necessário, definir medida específica removendo apenas filtro de ID_Vagao, documentando a semântica; nunca somar médias ou calcular KPI no TypeScript.

## Validar
Executar consultas EVALUATE de totais e por ID_Vagao (SUMMARIZECOLUMNS), por intervalos de data e status; comparar com Excel; testar contexto vazio. Listar medidas criadas, valores e formatação. Salvar no Desktop e confirmar persistência TMDL antes do Unified MCP. Não marcar testes não executados como aprovados.
