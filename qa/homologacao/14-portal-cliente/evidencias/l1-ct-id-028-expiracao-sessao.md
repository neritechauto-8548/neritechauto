# CT-ID-028 — expiração absoluta e por inatividade

**Objetivo:** confirmar que a autenticação Portal rejeita uma sessão vencida por qualquer um dos dois limites, sem depender do frontend.

## Aplicabilidade

Aplicáveis: 01–04 (retomada, branch e ambiente DEV efêmero), 07 (matriz), 14 (ciclo de sessão), 18–23 (autenticação, consulta API, persistência e segurança), 37–42 (teste direcionado, dados sintéticos, correção, evidência, checkpoint e Git).

Não aplicáveis: 05–06 e 08–13 (nenhuma rota visual, regra automotiva, campo ou CRUD foi alterado); 15–17 (sem jornada automotiva ou impacto em outros módulos); 24–36 (sem mudança de papéis, isolamento multiempresa, dados pessoais exibidos, layout, integração externa, exportação ou desempenho; o critério é inteiramente API + DB e não pede Playwright).

## Resultado

`PortalSessaoExpiracaoIntegrationTest#expiraPorInatividadeEPorPrazoAbsolutoIndependente` passou 1/1, sem falhas/erros. Configurou limites de teste de 300 s inativo e 600 s absolutos; não aguardou esses períodos em tempo real: ajustou timestamps sintéticos respeitando as constraints do schema.

- Sessão com `ultimo_acesso_em` 301 s atrás e `expira_em` futura recebeu HTTP 401.
- Sessão com atividade recente e `expira_em` vencida recebeu HTTP 401.
- O PostgreSQL preservou ambos os estados e confirmou que expiração não depende de `revogada_em`.
- Tempo da classe: 36,17 s; Maven: 40,782 s. PostgreSQL 16 via Testcontainers; Flyway V390. Sem escrita no DEV persistente, HML ou PRD.

A primeira execução da fixture falhou por violar a constraint `ultimo_acesso_em >= criada_em`; os timestamps sintéticos foram ajustados para formar sessões válidas, e o reteste direcionado passou. Não houve falha funcional.
