# Backoffice — checkpoint DEV — 10/12/2026

**Estado global: PARCIAL; NO-GO para homologação integral e promoção.** A consulta de Assinaturas foi corrigida e as 19 rotas atuais passaram pelo smoke autenticado. Isso não homologa as 34 telas nem os controles das 42 seções.

**Matriz:** [matriz-integral-2026-12-09.md](matriz-integral-2026-12-09.md), com adendo de execução de 10/12. **Alteração anterior:** `794df0352cb7c46283eb54c33ad1f4db028b37c8`; esta continuidade inclui uma migration e alterações de menu/teste pendentes de commit na branch `neritech/master`.

## Execução DEV

- PostgreSQL 16 local no DEV, 49 migrations até V404; API `:8080` e Backoffice `:3002` responderam aos health checks após reiniciar a API com o build atual.
- Conforme orientação do proprietário, o autenticador não é exigido no fluxo de QA DEV. A exceção sem MFA continua limitada à conta sintética configurada e ao backend DEV local.
- Após o E2E real, a sessão sintética foi encerrada com HTTP 204; consulta final mostrou zero sessões ativas e zero falhas/bloqueios de login para a conta QA. `FrontEnd/playwright/.auth/dev-backoffice.json` foi removido.
- V404 foi aplicada somente ao DEV após backup validado: revogou as vinculações legadas de `ADMINISTRADOR`, `FINANCEIRO.assinaturas.editar`, `OPERACOES.empresas.visualizar` e `SUPORTE` para `comunicacao.editar`, `auditoria.visualizar` e `usuarios.visualizar`. Nenhum grant novo ou perfil foi criado/removido; não havia usuários ativos dos perfis afetados. Nenhum acesso a HML/PRD ocorreu.

## Verificações desta retomada

| Verificação | Resultado |
| --- | --- |
| Backend `BackofficeAssinaturasControllerTest` | 3/3 aprovados; regressão verifica que a moeda vem do plano. |
| Backend Backoffice (`Backoffice*Test` + parser de catálogo) | 73/73 aprovados; inclui 7 testes de acesso administrativo e teste de upgrade V403→V404. Não cobre autorização HTTP para os nove perfis. |
| Playwright real DEV `scripts/dev/test.sh --codex-cloud --backoffice-only --skip-stripe-health` | 4/4 aprovados: login/dashboard sem autenticador em DEV, menu sem placeholders/rotas inexistentes, grants efetivos após V404 e leitura de sessão/auditoria. |
| Backoffice typecheck, lint e build | Aprovados depois da simplificação do menu; build lista 25 entradas técnicas, incluindo `/_not-found` e `/icon.svg`, sem criar rotas de negócio novas. |
| Inspeção visual do menu | Capturas temporárias revisadas em 1440×1000 e 390×844; menu desktop e drawer mobile renderizados com os destinos ativos. Capturas removidas após a inspeção. |
| Smoke autenticado das rotas ativas | 19/19 HTTP 200; zero falhas de API, erros de página ou erros de console. Todas seguem pendentes de homologação funcional. |
| Health, PostgreSQL e Flyway | API/Backoffice saudáveis; PostgreSQL autenticado; 49 migrations até V404 sem pendências. Sessões de QA revogadas; 0 sessões ativas e arquivo local de autenticação ausente. |
| `git diff --check` | Aprovado. |

Na primeira tentativa desta retomada, o processo antigo da API não concluiu uma chamada POST de login. A API DEV foi reiniciada com o build atual; health check, login real e os quatro testes passaram em seguida. O script de inicialização preservou o processo frontend já ativo ao falhar a inspeção de `/proc`; o health do Backoffice e o E2E confirmaram o serviço. A rota `/assinaturas` apresentou HTTP 500 no primeiro smoke anterior por referência a `assinaturas_empresas.moeda`; a consulta agora usa `planos_assinatura.moeda`, e o smoke posterior passou sem erros.

## Pendências que mantêm NO-GO

- BO-17 aprova nove perfis; o banco DEV em V404 mantém sete perfis e 18 permissões cadastradas. A comparação 9 oficiais × 7 técnicos não presume equivalências. V404 revogou grants legados fora do escopo comprovado e não adicionou grants. A matriz granular por recurso, ação e campo continua sem decisão homologada.
- As 14 telas sem rota foram avaliadas individualmente: 6 consolidáveis, 4 futuras, 1 redundante e 3 capacidades jurídicas obrigatórias. Os placeholders foram retirados do menu; nenhuma rota, permissão, regra jurídica ou dado foi removido. Blog permanece histórico N/A por BO-12.
- Ainda faltam requisitos e critérios de aceite por controle, revisão integral das 34 telas, autorização por ação, isolamento multiempresa, fluxos CRUD, integrações reais, acessibilidade WCAG 2.2 AA, performance e critérios completos de regressão.
- Nenhum percentual de conclusão pode ser calculado com o denominador de controles ainda indefinido. Apenas DEV foi validado; não há autorização para promoção.

## Próximos passos

1. Definir com Jurídico a publicação/versionamento de documentos, o acesso e retenção de aceites, o fluxo mínimo de privacidade e a fonte oficial dos dados corporativos.
2. Aprovar a tradução de BO-17 para recursos/ações; manter os nove perfis sem equivalências presumidas e testar positivos/negativos por endpoint.
3. Completar o catálogo de controles, rastrear UI→API→serviço→dados e homologar cada ação com evidência DEV.
4. Só recalcular o parecer depois de executar o conjunto completo de controles aplicáveis; promoção permanece bloqueada até GO formal.
