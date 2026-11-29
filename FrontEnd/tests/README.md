# Suítes Playwright

Os `.spec.ts` ficam organizados por módulo e tela, para a árvore do UI Mode refletir a navegação do sistema. Consulte [a configuração e comandos](../playwright/README.md) e [a matriz de cobertura](MATRIZ-COBERTURA.md).

## Módulos

Os diretórios 00–16 seguem a estrutura aprovada no pedido. Pastas com `.gitkeep` e `PENDENTE` documentam telas sem cenários automatizados reais. Nenhum teste vazio foi criado. Testes atuais continuam em nível de fluxo; a divisão por CRUD, responsividade e acessibilidade será ampliada quando houver cobertura aplicável.

## Princípios

- Importar `test` e `expect` do fixture central.
- Usar tags Playwright para escopo e segurança.
- Dados de teste devem ser sintéticos, isolados por execução e removidos pelo próprio teste quando a exclusão for segura.
- Não usar clientes reais nem fazer limpeza geral de ambiente compartilhado.
- Colocar evidências em `playwright/results/`, não junto dos fontes.
- Manter os testes independentes da ordem e revisar o isolamento antes de ativar paralelismo.
