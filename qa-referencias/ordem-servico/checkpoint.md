# Ordem de Serviço — checkpoint 2026-11-13

## Referências
- Diretório: `C:\Users\alexa\OneDrive\Documentos\sistemas telas\Ultracar NeriTech\ultra new\07 - Orçamentos e Serviços\04 - ordem serviço`.
- Inventário: 83 arquivos (66 imagens e 17 PDFs), todos com SHA-256; 21 páginas PDF renderizadas e revisadas em pranchas locais temporárias.
- Cada referência está mapeada em `matriz-requisitos.csv` (12 requisitos) e tem análise individual em `inventario.csv`.

## Ambiente confirmado
- Backend local: Spring profile `prod`; JDBC do `backend/.env`: `jdbc:postgresql://localhost:5434/nerisys`; PostgreSQL 15.4; schema `public`.
- Processo JDBC ativo em `127.0.0.1`; configuração do processo coincide com `.env` carregado por Spring Dotenv.
- Flyway: V366, V367 e V368 aplicadas com sucesso em `nerisys.public`; V366 criou `informativos` e `informativos_destinatarios` (não é migration necessária para OS nesta retomada).
- Login Playwright realizado no formulário real: userId 14, empresa/tenant 12; sessão guardada fora do Git em `%LOCALAPPDATA%\NeritechAuto\playwright\ordem-servico.json`.
- Não houve gravações fora de `nerisys` e da base local isolada para integração. A base de integração usa somente DDL extraído do schema, sem dados.

## Trabalho realizado e evidências
- Criada OS sintética via frontend autenticado: POST 201; id 22, `numero_os` `OS-30847`; linha verificada em `ordens_servico` com `empresa_id=12`, cliente sintético e marcador interno `TESTE_MVP_`.
- Leitura autenticada GET 200, recarga preservou os dados; busca por número localizou a linha.
- Edição pelo detalhe: PUT 200; marcador `_EDITADO` conferido no DTO e PostgreSQL.
- Exclusão pela ação de menu adicionada (exigência faltante do frontend), com confirmação; DELETE 204; banco confirmou ausência do registro e dependências antes da exclusão tinham contagem zero.
- `OrdemServicoTenantIntegrationTest`: 1 teste/0 falhas/0 erros aprovado em PostgreSQL 15.4 com schema atual local (base isolada sem registros copiados), incluindo isolamento tenant e CRUD.
- `yarn build`: aprovado; avisos de orçamento SCSS preexistentes nas telas de cliente/perfil.
- Comparação visual detectou divergência relevante entre o menu/listagem e as referências (abas de OS e muitas colunas/ações não aparecem). Captura técnica temporária: `%TEMP%\neritech-os-list.png`; detalhe: `%TEMP%\neritech-os-detail.png`.

## Limitações e gates pendentes
- Os fluxos de itens/compras/cotações, inspeção/checklists, atividades, comunicações, comissões/financeiro, calendário, indicadores e importações continuam sem testes Playwright reais nesta sessão.
- Não foram feitas comparações 1:1 de todas as 66 imagens nem gerados os documentos reais do sistema para comparação com os 17 PDFs.
- A validação total de schema via Hibernate revelou mapeamento preexistente fora do escopo: entidade `aliquotas_impostos` espera `aliquota`, ausente na tabela PostgreSQL. A integração foi executada com `ddl-auto=none` sobre schema real; Flyway V319 de uma base vazia também falhou por logins de duas letras que violam constraint de 3 caracteres. Nenhuma migration aplicada ao banco principal foi editada.
- V366/V367/V368 já estavam aplicadas; nenhuma migration nova de OS foi necessária para os fluxos cobertos.

## Próximo passo concreto
1. Resolver divergências visuais/funcionais da listagem de OS e comparar cada referência 1:1.
2. Validar os 10 requisitos restantes por Playwright e PostgreSQL, incluindo saídas PDF reais.
3. Corrigir falhas e executar regressão relevante; então atualizar estados e evidências desta matriz/checkpoint.

## Status
`PARCIAL — NÃO VALIDADO` (gates visual, cobertura total, documentos e fluxos não executados pendentes).
