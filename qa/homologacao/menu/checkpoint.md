# Checkpoint — Remoção de itens do menu

## Estado em 04/12/2026

- Alvo: menu lateral, links “Recepção / Check-in” e “Entrega / Check-out”.
- Branch: `neritech/master`; base: `389c56e8`.
- Controle MN-01: **APROVADO**. Os dois rótulos não existem no JSON estático usado pelo login e pelos menus; a navegação lateral preserva os demais itens.
- Preservados: “Solicitações dos clientes”, “Recepção” genérica no fallback, “Ordens de serviço”, “Agenda”, “Boletos bancários” e “Conciliação bancária”.
- Alteração de produto restrita a `FrontEnd/public/data/menu.json`. O fallback já não continha os dois rótulos; sem mudanças em rotas, permissões, backend ou banco.
- Evidência da fonte estática: [verificação do menu](evidencias/verificacao-menu-2026-12-04.json).
- Testes direcionados: Karma/Chrome Headless, navegação lateral, **8/8 aprovados**, 18,56 s. A suíte cobre o fallback e preservação da estrutura da navegação.
- Sem serviços DEV, banco, autenticação integrada ou Playwright: não aplicáveis à alteração somente de configuração estática; sem mudança de código que exija inicializar esses serviços.

## Aplicabilidade do catálogo de 42 seções

- Aplicáveis: 01 (alvo e estado Git), 03 (escopo e DEV), 06 (itens do menu), 07 (controle MN-01), 22 (alteração de configuração existente), 27 (navegação/interface), 37 (teste direcionado), 40 (evidência), 41 (checkpoint/status) e 42 (entrega Git).
- Não aplicáveis: 02, 04–05, 08–21, 23–26, 28–36 e 38–39. A tarefa remove dois links estáticos; não inclui tela CRUD, regras ou jornadas de negócio, persistência, APIs, credenciais, autorização, dados pessoais, estilo/componente visual, integrações, Playwright ou testes de domínio.

## Matriz e critério de aceite

Ver [matriz-menu.csv](matriz-menu.csv). Retomada encerrada: não há controles aplicáveis pendentes para este pedido.
