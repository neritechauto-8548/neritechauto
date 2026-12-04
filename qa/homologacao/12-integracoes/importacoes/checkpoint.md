# Checkpoint — Importações

## Estado da retomada — 04/12/2026

- Alvo: centro SaaS de Importações; rota `/importacoes/visual` (redirecionamento de `/importacoes`).
- Branch: `neritech/master`; SHA base: `b9a06088` (`fix(patio): homologate linked service orders`).
- Não existia checkpoint anterior para esta rota. As alterações locais de outros módulos foram preservadas e não foram incluídas neste trabalho.
- Escopo visível: nove tipos de arquivo (Clientes, Fornecedores, Veículos, Serviços, Peças, NCM, Plano de contas, Financeiro e Ordens de serviço) e Histórico.
- Matriz: 11 controles independentes — 4 `APROVADO`, 6 `REPROVADO`, 1 `BLOQUEADO`; cobertura aprovada 4/11 (36,4%). Não há `PENDENTE` sem diagnóstico: os controles restantes têm defeito observado ou bloqueio identificado.
- Catálogo: 40 seções aplicáveis; 2 não aplicáveis (02, perfil profissional, orientação do executor; 34, não há integração externa nesta rota). Justificativas individuais em [aplicabilidade-42-secoes.csv](aplicabilidade-42-secoes.csv).

## Implementações e evidências concluídas

- Corrigido o contraste do texto secundário do centro para atender o critério Axe AA verificado.
- O botão de modelo agora baixa um CSV UTF-8 com BOM, delimitado por `;`, com cabeçalho derivado dos campos do tipo selecionado. O teste comparou o arquivo real com os campos exibidos nos nove modelos.
- Adicionado teste Playwright de DEV para autenticação, pesquisa/seleção, download dos nove modelos, responsividade em 320/768/1440 px e Axe no escopo desta tela.
- Build Angular `development` concluído; detalhes e avisos em [execucao-dev.md](evidencias/execucao-dev.md).
- Execução final: 3/3 Playwright aprovados (inclui setup de autenticação real), 18,7 s de suíte; sem escrita de dados. Detalhes em [execucao-dev.md](evidencias/execucao-dev.md).
- Health DEV: PostgreSQL 16.16 em `127.0.0.1:5434/nerisys`, `SELECT 1`, 30 migrations até V385, backend e Angular saudáveis.

## Engenharia reversa e lacunas impeditivas

- O componente `ImportacoesVisual` não injeta `HttpClient` nem serviço de importação. O botão de arquivo está desabilitado e não há `<input type="file">`.
- Estados de fila, validação, revisão, sucesso, erros e histórico são exemplos locais selecionados por query string; não correspondem a uma execução nem a dados do tenant. A lista de histórico é fixa.
- Validação, política de duplicidade, confirmação, cancelamento, ordenação/atualização do histórico e download de erros não executam ações de negócio.
- Há importadores especializados em alguns módulos, mas a rota não os chama. Seus contratos variam; os campos exibidos aqui não equivalem necessariamente aos DTOs existentes. O endpoint de catálogo do Backoffice é outro produto e não foi reutilizado para dados SaaS.
- Não foi encontrada API genérica desta tela que faça validação prévia, confirmação transacional, auditoria, histórico paginado e isolamento por empresa. Nenhuma chamada de escrita ou alteração de banco foi feita.
- Por isso, não é seguro afirmar importação ou isolamento por tipo. A integração do processamento está reprovada; a validação de permissões e isolamento de uma futura operação de escrita está bloqueada pelo contrato/API ausente.

## Próxima etapa retomável

Definir a direção funcional antes de implementar gravações: (A) importador unificado com contratos por tipo, política de duplicidade, transação/resultado por linha, permissões, auditoria e histórico tenant-scoped; ou (B) centro que direciona aos importadores especializados existentes e deixa tipos sem suporte identificados como futuros. A decisão altera os contratos e a experiência de nove domínios; não foi inferida nem codificada sem requisito.

Depois da decisão, retomar pelos controles IM-04 a IM-10, mantendo aprovados IM-01 a IM-03 e IM-11 enquanto rota, código, dados e critérios permanecerem equivalentes. Não repetir os testes já aprovados sem alteração que os afete.

## Git e escopo

- Alterações desta etapa: componente, teste Playwright e esta trilha QA. Nenhuma migration ou API backend alterada.
- A publicação do checkpoint registra homologação parcial em DEV, não aprovação integral nem validação HML/PRD.
