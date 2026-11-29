# Validação de Usuários

## Ambiente local

- Branch atual `neritech/master`, com mudanças anteriores preservadas no índice. Nenhum commit ou push nesta entrega.
- Angular em `127.0.0.1:4200`, Spring Boot em `127.0.0.1:8080/api`. O PostgreSQL 15.4 confirmado em loopback usa a porta `5434`. O banco `nerisys` foi consultado em leitura para o diagnóstico inicial.
- As fixtures de navegador ficam em `neritech_usuarios_browser_2711_test`. A suíte de integração aponta para `neritech_usuarios_2711_test`. As duas bases foram criadas para a validação.
- A configuração privada do navegador fica em `backend/target/usuarios-2711-sessao-local.json`, ignorada pelo Git. A configuração SMTP local usa portas `1025` e `8025` e aceita somente destinatários `@neritech.test`.

## Verificações concluídas

- Ao executar Maven offline, use `backend/target/maven-repo` para os testes. O cache `backend/tmp/maven-repository` compila, mas não tem o Surefire 3.1.2. Java 23 é o JDK instalado e Maven compila para Java 21.
- O Flyway aplicou as 15 migrações em banco vazio e atualizou a base do navegador de V14 para V15. O teste de regressão Maven aprovou 74 casos, e o complemento de JWT aprovou 3 casos.
- A verificação adicional do cenário de exclusão conferiu OS, venda direta, orçamento, compra e caixa antes e depois da operação, com os registros preservados no PostgreSQL.
- O Playwright com login real aprovou os cinco fluxos de Usuários, incluindo as duas empresas, a preferência de negrito e a definição de senha por SMTP local. O Chromium confirmou o zoom nativo de 200%.
- Os 28 testes Angular selecionados passaram com o Chromium conectado ao Karma em loopback. A conexão direta contornou o tempo excedido no launcher padrão do Karma.
- As evidências finais estão em `qa-auditoria-global/usuarios/evidencias/`. Os logs locais ficam em `backend/target/usuarios-2711-*.log`.

## Serviços para retomada

- O script temporário `backend/target/usuarios-2711-iniciar-backend.ps1` inicia o backend no banco isolado do navegador com as credenciais lidas da configuração local.
- Na raiz `FrontEnd`, o servidor usou `ng serve --host 127.0.0.1 --port 4200 --proxy-config proxy.config.js --hmr=false`.
- O coletor SMTP de homologação fica em `backend/target/usuarios-2711-smtp.cjs`. Para reexecutar o teste de convites, defina `PLAYWRIGHT_USUARIOS_CAIXA_SMTP` com a URL do coletor local.
