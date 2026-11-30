# PRD

**Estado: configuração preparada; operação e deploy não validados nesta execução.** `prod` é o perfil Spring de PRD. O Compose existente continua sendo o manifesto de produção e agora mapeia explicitamente as variáveis `_PROD`; possui PostgreSQL persistente existente. Não iniciar, recriar volumes nem implantar como parte da configuração local.

O perfil exige PostgreSQL, JWT, Stripe Live e segredos próprios. A aplicação exige Stripe Live em PRD. O guard valida destino de banco por hostname e nome configurados, além do perfil explícito. Segredos devem vir do secret store/ambiente do deploy, nunca deste repositório.

Domínios oficiais propostos na solicitação: `neritechauto.com.br`, `app`, `portal`, `backoffice` e `api`. Nenhum DNS, certificado, endpoint ou deploy foi alterado ou testado.
