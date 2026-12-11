---
name: trainrank-analise-dados
description: Inspecionar e validar a base ferroviária fictícia antes da modelagem Power BI.
---
# Análise da base
Use `data/RailTwin3D_Base_Ficticia.xlsx` sem alterar seu conteúdo. Importe a planilha Operacao com cabeçalhos promovidos; nome da tabela pretendido: `Operacao`. Confirme o nome real.

## Dicionário
- Inteiro: ID_Registro, Falhas_Registradas.
- Texto: ID_Vagao, ID_Composicao, Tipo_Vagao, Status, Natureza_Dados.
- Data: Data_Referencia, Ultima_Manutencao, Proxima_Manutencao.
- Decimal: Temperatura (°C), Disponibilidade (fração 0–1), Horas_Operacao (h/dia), Quilometragem (km/dia), Consumo_Energia_kWh (kWh/dia), Custo_Manutencao (R$).

## Validação
Verificar 1.460 linhas, 16 colunas, quatro IDs V001–V004, TRAIN001, 365 registros por carro em 2025, unicidade de ID_Registro e de ID_Vagao + Data_Referencia. Verificar nulos, valores negativos, disponibilidade entre 0 e 1, horas entre 0 e 24, coerência da disponibilidade com horas/24 (tolerância de arredondamento), datas de manutenção em relação à referência e status disponíveis. Não corrigir silenciosamente inconsistências. Status é atributo histórico diário; não significa estado atual real.

Não somar temperatura, disponibilidade ou datas. Quilometragem e horas são valores diários, não hodômetros acumulados. Relatar resultados observados e limitações. Manter a tabela Teste até substituir os vínculos do visual antigo.
