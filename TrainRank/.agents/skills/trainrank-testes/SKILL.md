---
name: trainrank-testes
description: Validar build, seleção, dados, filtros cruzados e entrega do TrainRank.
---
# Checklist de testes
- Confirmar base com 1.460 registros e IDs V001–V004.
- Conferir DAX por carro, período e total; percentual, moeda, datas, contexto vazio.
- Confirmar build e versão do PBIVIZ; importar pacote novo no Desktop e vincular todos os roles.
- Renderizar quatro carros; testar rotação, zoom, deslocamento e restaurar câmera.
- Clicar cada carro: aba correspondente ativa, destaque correto e dados iguais a tabela nativa filtrada.
- Clicar cada aba: carro correspondente destacado e painel correto.
- Testar seleção de peça: métricas apenas do carro ancestral; engates sem dados.
- Limpar seleção, clicar vazio, alternar rapidamente, redimensionar visual, testar filtro externo de data e carro; sem dados deve ser explícito.
- Confirmar filtros cruzados por SelectionManager (seleção e limpeza); verificar configuração Editar interações no Desktop.
- Verificar cores de status, contraste, formatos, ausência de textos cortados e aviso fictício.
- Validar PBIR e abrir projeto no Desktop. Salvar PBIX e screenshot; preservar fonte TS e PBIVIZ.

Registrar cada teste com status aprovado/reprovado/não executado, evidência e correção. Não alegar execução no Desktop sem evidência. Para Git, excluir node_modules, cache, arquivos locais, certificados, credenciais, backups; incluir código, base fictícia, skills e documentação. Não publicar sem autorização.
