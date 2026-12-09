# Histórico — checkpoint 2B — 09/12/2026

> Snapshot do checkpoint anterior à validação autenticada desta retomada. Contagens, credenciais disponíveis e testes descritos abaixo são históricos; use o checkpoint atual e a matriz integral como fonte de estado.

# Backoffice — checkpoint 2B — 2026-12-09

**Estado:** parcial; não homologado. Este checkpoint cobre navegação e uma entrada direta para modelos de mensagens. Não representa a homologação das 34 telas nem a aplicação das 42 seções da metodologia BO-20.

**Fonte funcional:** [03. Backoffice](https://app.notion.com/p/42601fd65a9c8146aa4dcb06752d2f30), decisões vigentes BO-02/BO-12/BO-17/BO-18/BO-20. O escopo permanece em 11 módulos e 34 telas; Blog foi revogado e o Site institucional segue com escopo pendente.

## Recorte implementado

- O menu apresenta os 11 módulos e as 34 entradas aprovadas. 19 entradas apontam para funcionalidades existentes; 15 são rótulos inertes marcados como fase futura ou escopo pendente. Isso não classifica as telas existentes como homologadas.
- A tela de Modelos de mensagens ganhou a URL `/comunicacao/modelos`, reutilizando a implementação de comunicação já existente. Não inicia envio de e-mail.
- A navegação abaixo de 1024 px abre como drawer de 264 px, fecha pelo Escape, backdrop ou seleção de rota, expõe estado e controles ARIA e recebe foco. O botão foi posicionado fora da etiqueta fixa DEV.
- Foi incluído link para pular ao conteúdo principal e marcação da rota corrente. O módulo nativo de Suporte saiu do menu; rotas e dados preexistentes foram preservados.
- Os itens sem rota só são mostrados como inativos ao perfil Superadministrador. Não foram criadas permissões nem acesso de dados para telas futuras.

## Evidências executadas

Ambiente: DEV local no Cloud, branch `neritech/master`; banco PostgreSQL `nerisys` em `127.0.0.1:5434`.

| Verificação | Resultado |
| --- | --- |
| `bash scripts/dev/test-backend.sh -Dtest='Backoffice*Test'` | 68 testes aprovados; backend não foi alterado neste recorte. |
| `FrontEnd` — Playwright `--config playwright.backoffice.config.ts` | 29/29 aprovados, incluindo contagem de módulos/entradas, rota de modelos, viewport de 320 px e fechamento por Escape. Os testes de navegador usam respostas mockadas. |
| Backoffice — `npm run typecheck` | Aprovado. |
| Backoffice — `npm run lint` | 0 erros; 2 avisos `react-hooks/incompatible-library` preexistentes em `catalogo/page.tsx` e `empresas/page.tsx` (`useReactTable`). |
| Backoffice — `npm run build` | Aprovado; 24 rotas, incluindo `/comunicacao/modelos`. |
| `bash scripts/dev/start.sh --codex-cloud` | API, Angular, Landing, Portal e Backoffice responderam; histórico Flyway com 30 migrações bem-sucedidas até V385 e sem pendências. O script usa a porta 3002 para o Backoffice; a referência documental 3003 permanece como divergência aberta. |
| Checagens HTTP no DEV integrado | `/login` 200; readiness da API 200; `GET /api/v1/backoffice/auth/me` sem sessão 401. |

O Playwright foi executado contra um servidor local do Backoffice com APIs mockadas, não contra identidade e persistência reais. Não há credenciais administrativas DEV com senha e TOTP disponíveis para um E2E autenticado. A partida DEV usa o seed de QA previsto pelo script; os registros semeados não foram auditados neste recorte.

## Pendências que impedem homologação integral

- A reconciliação das 42 seções da metodologia de qualidade e dos controles obrigatórios aplicáveis, com evidência por controle/ambiente, ainda não foi feita. Não há percentual confiável nem GO; o parecer oficial segue NO-GO para homologação integral e promoção.
- BO-17 exige MFA TOTP e nove perfis. A migração existente V374 registra sete perfis e 17 direitos. A matriz granular aprovada ainda precisa ser reconciliada; este trabalho não alterou grants, usuários ou migrações.
- 15 entradas do menu ainda não têm implementação ativa; 14 estão em fases futuras e o Site institucional depende de delimitação de escopo. Regras comerciais, financeiras e jurídicas também aguardam especificação aprovada.
- A aplicação abrangente do Design System, validação WCAG, autorização por ação, E2E com login/MFA e persistência, e homologação em HML permanecem em aberto.
- Nenhum card do Trello foi movido; nenhum código foi promovido ou implantado em HML/PRD.

## Próxima retomada

Continuar a auditoria BO-17/segurança e o mapeamento dos controles BO-20, reconciliar a porta 3002/3003 e os nove perfis com o responsável pelos requisitos, então implementar módulos faltantes na sequência normativa de APP-004. Exigir credenciais QA autorizadas antes do E2E de autenticação real; preservar DEV como único ambiente de execução desta fase.
