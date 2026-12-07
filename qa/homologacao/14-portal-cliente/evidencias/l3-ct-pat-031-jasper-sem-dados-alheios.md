# CT-PAT-031 — Jasper sem dados de outras empresas

**Data:** 07/12/2026  
**Resultado:** APROVADO  
**Implementação relacionada:** `735c5db3`  
**Teste de isolamento:** alteração local ao teste de integração; sem mudança de código de produção

## Critério de aceitação

O comprovante Jasper de entrega contém apenas os dados da oficina, cliente, veículo e evento autorizados. Dados persistidos de outra empresa não podem aparecer no PDF nem ampliar o escopo da consulta.

## Evidência API e PostgreSQL

`PortalConviteIntegrationTest#comprovanteEntregaPdfExigeEventoDeSaidaRealEVinculoAoVeiculo` passou **1/1**, sem falhas ou erros, em PostgreSQL 16.16/Testcontainers. Flyway aplicou as migrations no banco efêmero até V394. O método levou 43,88 s e o Maven 52,839 s.

O teste criou uma segunda oficina, persistiu identificadores-canário no nome da empresa e no veículo dessa oficina e gerou o PDF da entrega real autorizada da primeira empresa. O texto extraído do PDF continha os dados do evento autorizado e não continha o nome da outra empresa, a marca do veículo alheio nem o modelo-canário. A consulta de produção seleciona somente o evento e os campos necessários, com filtros por empresa, cliente, veículo e evento `ENTREGUE`; o Jasper recebe esses valores explicitamente como parâmetros.

O mesmo teste confirmou que evento inexistente, veículo não vinculado e credencial de outra empresa retornam 404, e que a ausência de sessão retorna 401. Os dados foram criados apenas no banco Testcontainers descartável.

## Evidência ponta a ponta reutilizada

O CT-PAT-030 já comprovou, com login Portal real, Spring, Next.js e Chromium, a listagem e o download do comprovante de entrega pelo BFF autenticado. Essa evidência permanece válida porque este controle acrescentou apenas dados-canário e asserções ao teste de integração; não houve alteração de API, BFF, interface ou template Jasper. A captura inspecionada do fluxo real está em `ui/portal-ct-pat-030-entrega-real.png`.

## Situação após o controle

CT-PAT-031 aprovado. A matriz registra **120/168 critérios aplicáveis aprovados, 47 pendentes, 1 bloqueado, 2 não aplicáveis e 0 reprovados** (170 controles). A homologação integral continua **NO-GO**. Próximo controle: CT-PAT-032 — fluxo mobile com login real.
