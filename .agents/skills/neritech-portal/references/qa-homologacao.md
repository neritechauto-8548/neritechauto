# QA e homologação
Aplicar metodologia oficial de 42 seções integralmente quando escopo for homologação completa. Buscar versão/IDs no Notion ou neritech-auto; esta lista não substitui a metodologia. Obter matriz oficial (170 CT históricos, verificar versão vigente), preservar IDs, registrar novos casos justificados e critérios de aceitação.

## Cobertura mínima por funcionalidade aplicável
- Rotas, navegação, campos/labels/máscaras, defaults, limites, validação de positivos/negativos, duplicidade, concorrência, CRUD/estados, busca/filtro/paginação, persistência após reload, dependências e efeitos no SaaS.
- Testes unitários frontend/backend, contratos e integração Spring + PostgreSQL real isolado, migrations Flyway, E2E Playwright com login real, autorização negativa direta na API, acessibilidade automatizada e manual, regressão, build e análise estática.
- Testar duas oficinas e dois clientes, conta multi-vínculo, revogação, sessão expirada, falhas de rede/API, 401/403/404, loading/vazio/erro, navegação teclado, zoom 200%, viewport 320/768/1440. Verificar detalhes do domínio conforme escopo, inclusive documentos quando aprovados.
- Fixtures sintéticas identificadas por execução; limpeza seletiva e evidência de ausência de resíduos. Nunca truncar banco compartilhado ou usar produção. Não registrar senhas ou cookies. Screenshots/traces sanitizados.

## Política de execução
Testes focados por mudança; suítes completas ao fechar gates integradores e homologação final. Retestar defeitos e regressões relevantes. Não substituir login real por mock para declarar E2E integral, não usar skips/bypass/redução de asserts. Classificar aprovado, falhou, bloqueado, não executado, não aplicável com justificativa. Informar resultado por camada e ambiente, SHA, comandos e evidências. Tests flaky exigem investigação, não reexecução até verde.

## Cálculo e decisão
Denominador = controles obrigatórios aplicáveis do escopo; aprovados = controles com evidência válida. Cobertura de execução e taxa de aprovação são distintas. Controles parcialmente testados não contam como aprovados. N/A precisa justificativa verificável. GO integral somente se 100% dos controles obrigatórios aplicáveis aprovados, gates cumpridos, sem bloqueios, evidência válida e documentação sincronizada ou pendência explicitamente tratada conforme regra oficial. Caso contrário, NO-GO integral e checkpoint. GO DEV não autoriza deploy HML/PRD.
