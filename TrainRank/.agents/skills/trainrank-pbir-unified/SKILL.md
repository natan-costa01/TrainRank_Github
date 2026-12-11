---
name: trainrank-pbir-unified
description: Criar e validar relatório PBIP/PBIR com Unified MCP sem comprometer o visual customizado.
---
# Autoria do relatório
Inspecionar ferramentas disponíveis, get_diagnostics, projeto e estrutura (quando suportados). Confirmar modo safe-write, raiz autorizada e arquivos PBIP, Report/definition e SemanticModel. A estrutura do repositório usa `powerbi`, `data` e `RailTwin3D/railTwinVisual`, mas não presumir que o relatório PBIP está em POWERBI_REPORT_ROOTS. Se necessário, solicitar ajuste explícito ao usuário. Confirmar persistência das medidas antes de criar visuais.

Criar checkpoint. Não sobrescrever arquivos com Desktop aberto; salvar alterações do modelo antes de editar externamente e fechar sessão quando necessário. Usar Unified MCP para página, tema, visuais nativos, campos e formatação. Importação do PBIVIZ e vinculação do visual 3D devem ocorrer no Desktop se o MCP não suportar autoria/importação de custom visuals; não inventar operações ou JSON.

Se FIELD_NOT_FOUND ocorrer, inspecionar nomes TMDL e referências; não mudar medidas só para satisfazer parser. Edição direta PBIR somente com autorização, backup e schema real. Não usar propriedade Top inválida em Condition (erro anterior do RimaRank). Validar JSON, referências e relatório. Reabrir no Desktop e conferir renderização. Não confundir validate_report com validação de execução. Preservar o visual customizado, as medidas e dados. Relatar ferramentas efetivamente executadas, limitações e alterações.
