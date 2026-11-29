# Cargos

- A listagem oferece pesquisa, paginação, situação e edição. O CBO é opcional, a descrição fica disponível para edição e a opção de comissionamento é explícita.
- A ação de inativar usa o diálogo global e conserva o vínculo do funcionário. O cargo pode ser reativado pela edição. O toast global informa o resultado.
- O servidor normaliza composição Unicode e espaços. A comparação de nomes usa collation Unicode, com escritas de cargo serializadas por empresa durante a verificação de duplicidade.
- `CargoTenantIntegrationTest` aprovou unicidade, concorrência otimista, auditoria, proteção de vínculos e escopo. O Playwright aprovou cadastro sem CBO, inativação, filtro e reativação em Chromium.
- Ainda faltam a comprovação da paginação com uma lista maior, as regras de comissão herdadas e as exigências de EPI por cargo.
