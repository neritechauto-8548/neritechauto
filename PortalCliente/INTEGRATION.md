# Contrato de integração — Portal do Cliente

## Estado confirmado na branch `neritech/master` em 07/12/2026

O backend possui uma identidade externa segregada dos usuários internos, login com senha Argon2id, sessão opaca revogável, limite de tentativas, convites autorizados por tenant, aceite de vínculo e validação de oficina ativa. As migrations V387 e V388 passaram em PostgreSQL efêmero via Testcontainers. O banco DEV continua em V386; não foi migrado nem alterado.

Contratos implementados no backend:

- `POST /v1/portal/auth/login` e `POST /v1/portal/auth/logout`.
- `GET /v1/portal/sessao` e `GET /v1/portal/oficinas`.
- `POST /v1/portal/oficinas/{idVinculo}/selecionar`.
- `GET /v1/portal/veiculos?page&size&busca`, com `X-Portal-Vinculo` obrigatório e verificação de conta, vínculo, estado, empresa e cliente em cada chamada.
- Convite, ativação e aceite autenticado, descritos nos testes de integração do backend.

O BFF do Next.js usa `PORTAL_BACKEND_URL` para encaminhar os contratos. A credencial opaca fica no cookie `nt_portal_session` (`HttpOnly`, `SameSite=Lax`, `Secure` em produção); o navegador não recebe nem armazena essa credencial. `X-Portal-Vinculo` é um seletor não confiável: o backend valida sua associação a cada requisição. Respostas autenticadas usam `Cache-Control: no-store`.

## Rotas implementadas no Portal 2.0

- `/login`: chama o login externo segregado e configura o cookie de sessão.
- `/inicio`: shell autenticado com total de veículos consultado pela mesma projeção usada na listagem.
- `/veiculos`: busca e paginação via BFF; os campos de resposta são normalizados por allowlist.

A troca de oficina limpa os dados montados na área principal e valida novamente o vínculo no backend. `sessionStorage` guarda apenas o identificador de contexto da aba, nunca credenciais.

## Rotas legadas e integrações pendentes

`/historico`, `/os/[id]` e checklist compartilhado pertencem ao fluxo legado e continuam disponíveis conforme suas rotas existentes. A consulta pública de OS por código foi removida do Portal. Rotas legadas não devem ser usadas como prova de autenticação ou homologação do Portal 2.0.

Ainda faltam os contratos e telas de agendamento, serviços/histórico, detalhe/histórico do veículo, orçamento e decisão, documentos, perfil/notificações/privacidade, além das respectivas regras de autorização, persistência e efeitos no SaaS. A seleção de oficina e a listagem de veículos são a única projeção de negócio do Portal 2.0 neste checkpoint.

## Configuração

`PORTAL_BACKEND_URL` é uma variável server-side. Em desenvolvimento local, pode usar `http://localhost` conforme a configuração local; fora de localhost, o BFF exige HTTPS. Não use `NEXT_PUBLIC_` para endpoints internos, credenciais ou chaves.

As variáveis `PORTAL_CUSTOMER_HISTORY_ENDPOINT`, `PORTAL_CUSTOMER_DETAIL_ENDPOINT`, `PORTAL_CUSTOMER_APPROVE_ENDPOINT` e `PORTAL_CUSTOMER_REVISION_ENDPOINT` se aplicam somente aos handlers legados já existentes. `PORTAL_CUSTOMER_LOGIN_ENDPOINT` não é usado pelo novo login e deve ser removido de configurações locais antigas.

## Validação e limites

TypeScript passou com `npm run typecheck`. O build de produção isolado do Next.js e o Playwright Chromium com autenticação real passaram no fluxo registrado em [evidencias/l3-portal-e2e.md](../qa/homologacao/14-portal-cliente/evidencias/l3-portal-e2e.md). O backend foi exercitado com PostgreSQL Testcontainers, sem alterar DEV/HML/PRD. A matriz canônica continua NO-GO até que cada critério aplicável tenha sua própria evidência reproduzível.
