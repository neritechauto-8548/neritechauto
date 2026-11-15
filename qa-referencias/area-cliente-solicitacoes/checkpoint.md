# Validação — Solicitações de agendamento

## Escopo e referências

- Funcionalidade atual: menu **Área do cliente → Solicitações** em `FrontEnd/`.
- Referências inventariadas: 2 PNG, 0 PDF. Os dois PNGs estão registrados individualmente em `inventario.csv` com SHA-256.
- REF-001: calendário mensal vazio, filtros e seletor de empresa.
- REF-002: modo lista vazio com colunas Data/Hora, Veículo/Cliente, Empresa e Status.
- NeriTech preserva a identidade de marca do sistema. A comparação visual usa os tamanhos medidos dos arquivos: 1366×978 para REF-001 e 1151×355 para REF-002. A diferença visual remanescente é o shell NeriTech (topbar/sidebar) em relação ao shell Ultracar das capturas.

## Ambiente confirmado antes da gravação

- Perfil Spring: `prod`, iniciado em ambiente local autorizado.
- Datasource efetivo no log Spring: `jdbc:postgresql://localhost:5434/nerisys`.
- Banco/schema/versão: `nerisys`, `public`, PostgreSQL 15.4.
- Flyway antes da migration: V367; após aplicação: V368, `success=true`, rank 347.
- Usuário autenticado: ID 14; empresa/tenant: ID 12.
- Verificação inicial (somente leitura): empresa 12 tinha 8 clientes, 8 veículos, 0 tipos de agendamento e 0 agendamentos.

## Implementação

- Nova rota protegida `/cliente/solicitacoes`, habilitada no menu e no fallback de inicialização.
- Calendário/lista, pesquisa, filtros de status, associação de nomes de cliente/veículo e modal de detalhes.
- GET de solicitações limita SITE/APP ao tenant do usuário. Ações permitidas: confirmar pendente, recusar pendente ou cancelar confirmado; tentativas inválidas são recusadas e o histórico fica preservado.
- Migration V368 adiciona `RECUSADO` ao domínio e à constraint de `agd_agendamentos`.
- O seletor de empresa fica limitado à empresa autorizada pela API atual, que deliberadamente não lista outros tenants.
- Exclusão física e PDF/Jasper não se aplicam a esta tela/referências. Solicitações recusadas e canceladas mantêm histórico.

## Evidências de testes

- Angular: 5 testes direcionados passaram, incluindo busca por placa, lista/calendário, mês, associação de cliente/veículo, detalhe e guard de rota.
- Backend: `AgendamentoSolicitacoesServiceTest` e `AgendamentoPatioConflitoTest` passaram.
- Playwright com sessão real, usuário 14/empresa 12: CREATE de três registros `TESTE_MVP_SC01..03`, READ após recarga, pesquisa por cliente/número, filtros, alternância calendário/lista, navegação mensal, modal, confirmação, recusa e cancelamento.
- Persistência final no PostgreSQL: IDs 9/10/11 com estados CONFIRMADO/RECUSADO/CANCELADO; READ autenticado retornou os três.
- REF-001 comparada individualmente com `evidencias/REF-001-calendario.png`; REF-002 comparada individualmente com `evidencias/REF-002-lista.png`. A captura de REF-002 usa resposta vazia temporária durante a captura visual; testes de persistência e estados usam o PostgreSQL real em seguida.
- Resultado detalhado: `evidencias/playwright-resultado.json`.
- Jasper/PDF: não aplicável, não há saída documental nas referências.

## Avisos fora do escopo

- O shell carregou 4 respostas HTTP 400 para `/api/v1/rh/funcionarios/13/foto` e falhas CORS do widget de chat Tawk.to. As chamadas da tela de solicitações (`agendamentos`, clientes e veículos) não tiveram falha; Playwright não encontrou exceção JavaScript.
- Nenhuma alteração foi commitada.

## Estado dos gates

- Inventário: concluído (2/2 imagens, 0 PDF).
- Migration PostgreSQL: aplicada e verificada.
- Integração autenticada e persistência: concluídas.
- Testes Angular/Backend: concluídos.
- Playwright autenticado: concluído.
- Comparação visual individual: concluída (2/2).
- Build Angular final: `yarn build` concluído; sem erros. O Angular reportou apenas avisos de budget SCSS em arquivos existentes de perfil e cadastro/lista de clientes.
- Gate de escopo: concluído (2/2 imagens comparadas; 12 requisitos registrados; migration, integração PostgreSQL, Playwright, testes unitários e build aprovados).
