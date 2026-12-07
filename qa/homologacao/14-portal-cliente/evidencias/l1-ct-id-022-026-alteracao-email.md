# Lote de homologação — CT-ID-022 a CT-ID-026: alteração de e-mail

**Escopo:** reautenticação do cliente, confirmação do novo e-mail, unicidade concorrente, notificação do endereço anterior e invalidação de credenciais. A conta Portal permanece ligada aos vínculos de oficina pelo mesmo `conta_id`.

## Aplicabilidade das 42 seções

Aplicáveis: 01 (retomada do alvo e branch), 02 (identidade, backend, UX e QA), 03–07 (DEV, engenharia reversa, inventário e rastreabilidade), 09 (campos de e-mail e senha), 11 (atualização de identidade), 12 (ações de solicitar/confirmar), 14 (ciclo de token, conta e sessão), 15 e 17 (impacto limitado à identidade e aos vínculos Portal), 18–23 (transação, backend, API, PostgreSQL, arquitetura e segurança), 26–27 (privacidade, auditoria e UX), 29–32 (formulários, feedback, layout e semântica acessível), 34 (outbox de e-mail, parcialmente), 36–42 (Playwright, testes, dados sintéticos, correção, evidência, checkpoint e Git).

Não aplicáveis neste lote: 08 (nenhuma regra de operação automotiva mudou); 10 (sem CPF/CNPJ, placa, telefone ou outra máscara documental); 13 (sem lista, filtro ou tabela); 16 (não é jornada de serviço/oficina); 24 (conta externa, sem cargo ou permissão de colaborador); 28 (sem mudança tipográfica dedicada); 33 (sem alteração de consulta ou carga de dados que justifique teste de performance); 35 (sem relatório, impressão ou exportação).

## Resultados por controle

- **CT-ID-022 — APROVADO.** Solicitação sem sessão recebeu HTTP 401. Sessão válida com senha atual errada recebeu HTTP 403, sem token/outbox. A senha correta registrou solicitação com HTTP 202. Playwright acessou Minha conta com sessão Portal real e confirmou os estados do formulário.
- **CT-ID-023 — APROVADO.** O endereço só mudou após token de finalidade `ALTERACAO_EMAIL`; foi normalizado e marcado como verificado. Endereço já ocupado recebeu 409. Após confirmação, login no endereço antigo recebeu 401, novo login funcionou, vínculo ativo da oficina permaneceu acessível e token reutilizado recebeu 410.
- **CT-ID-024 — APROVADO.** Duas contas diferentes confirmaram simultaneamente o mesmo destino por HTTP real. Resultado 204/409; PostgreSQL confirmou exatamente uma conta para o endereço e um único token consumido.
- **CT-ID-025 — PENDENTE.** A transação revogou todas as sessões existentes e criou um evento de aviso cifrado para o e-mail anterior. O evento está `PENDENTE` no outbox; não existe despachante SMTP habilitado neste escopo, portanto a entrega ao destinatário não foi comprovada. Nenhuma mensagem real foi enviada durante os testes.
- **CT-ID-026 — APROVADO.** Senha incorreta foi negada antes de gerar token ou evento de e-mail; Playwright confirmou o erro e a conta permaneceu no endereço atual até uma confirmação válida.

## Execuções e evidências

- `PortalAlteracaoEmailIntegrationTest`: 2/2 aprovados, sem falha/erro; classe 40,36 s, Maven 47,906 s. Usou PostgreSQL 16 do Testcontainers e Flyway até V390.
- `PortalConviteIntegrationTest#playwrightAutenticaNoBackendRealListaVeiculoERevogaSessaoNoLogout`: Playwright real 1/1 aprovado, sem falha/erro; teste 65,86 s, Maven 72 s. O E2E cobriu login, solicitação com senha incorreta/correta, confirmação de token no navegador, remoção do fragmento da URL, revogação de sessão e preservação do vínculo de oficina.
- `PortalCliente/npm run typecheck` e `node --check FrontEnd/playwright/portal-auth-real-smoke.cjs`: aprovados; `git diff --check`: aprovado.
- A primeira execução Playwright teve uma falha no seletor do teste (anúncio de rota do Next também tinha `role=alert`); o seletor foi escopado ao alerta do formulário e os retestes direcionados passaram. Nenhuma tentativa revelou falha funcional do produto.
- Capturas: `ui/portal-alteracao-email-reautenticacao.png` e `ui/portal-alteracao-email-confirmada.png`.
- Ambiente: apenas PostgreSQL efêmero do Testcontainers; Flyway V390. DEV persistente, HML e PRD não foram usados. Não houve envio SMTP.

## Resultado de implementação

Backend expõe solicitação autenticada e confirmação pública por token. A senha atual é validada antes de criar token; a conta é bloqueada durante a solicitação; tokens anteriores são revogados; o destino é protegido pelo índice único existente; uma colisão concorrente retorna 409; a confirmação marca o e-mail verificado, audita a mudança, revoga sessões e enfileira aviso cifrado ao endereço anterior. BFF valida origem, limita payload e mantém o token no fragmento até a leitura no browser.

Nenhuma migration foi necessária: `contas_portal`, `tokens_conta_portal` e `outbox_portal` já suportam o fluxo.

## Atualização posterior de CT-ID-025

O estado acima registra a execução anterior e permanece como evidência histórica. Depois, o `PortalOutboxDispatcher` foi implementado e exercitado com SMTP local falso; CT-ID-025 foi aprovado para submissão SMTP e invalidação de credenciais. Consulte `l2-ct-id-025-aviso-email-anterior.md`. O teste não comprova entrega em caixa postal externa.
