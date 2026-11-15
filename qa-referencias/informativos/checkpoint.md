# Checkpoint — Informativos

- **Inventário:** quatro referências PNG, hashes/dimensões registrados; cobertura inventário↔matriz 4/4.
- **PostgreSQL:** `.env` local confirmou perfil `prod` e `localhost:5434/nerisys`; conexão efetiva PostgreSQL 15.4, schema `public`. Empresa 12 ativa (`NERITECH AUTO`); usuária de teste ID 14 ativa no grupo 15 (`ADMIN`). Flyway V366 aplicada e registrada como sucesso.
- **Fluxo real:** Playwright Chromium autenticado criou `TESTE_MVP_Informativo_<timestamp>` pela tela; POST 201; GET detalhe/listagem confirmou persistência e destinatários ID 14/grupo 15; notificações internas INFORMATIVO foram consultadas; busca, filtros, estado vazio, cancelar, drawer, modal, confirmação e DELETE 204 passaram. Fechamento do modal por Escape e largura móvel 320 px sem overflow externo também passaram.
- **Limpeza:** API administrativa autenticada removeu as notificações sintéticas inclusive de outros destinatários do grupo. Consulta PostgreSQL read-only final: V366 `success=true`, `informativos TESTE_MVP_=0`, `com_notificacoes_sistema TESTE_MVP_=0`.
- **Evidências visuais:** REF-001 a REF-004 reproduzidas, capturadas e comparadas; houve correção de espaçamento, largura/rodapé do drawer, cabeçalho acessível do modal e overflow dos filtros móveis. Capturas em `qa-referencias/informativos/evidencias/`.
- **Validação final:** Playwright `tests/informativos.spec.ts` 1/1 passou; `InformativoServiceTest` passou; build Angular de produção passou. O build exibiu avisos de orçamento CSS em arquivos de outras rotas. Uma execução anterior da suíte Angular ampla registrou 20 falhas em áreas fora de Informativos; a regressão direcionada de Informativos passou.
- **Credencial solicitada:** o usuário confirmou que a credencial V3 usada no Playwright é a mesma fixada no Prompt Mestre V4. O login autenticado confirmou usuária ID 14, empresa 12, perfil `ADMIN`.
- **Status:** CONCLUÍDO — 100% VALIDADO NO ESCOPO.
- **Git:** nenhum commit criado.

