# CI/CD

`.github/workflows/backend-ci.yml` compila e executa `mvn verify` em PRs e pushes para `master`, sem publicar imagem ou fazer deploy. O fluxo anterior publicava `latest` e acionava Portainer automaticamente em push de `main/master`; foi removido para evitar promoção a PRD sem segregação e aprovação.

Ainda não há GitHub Environments HML/PRD configurados ou workflow de deploy seguro, pois os ambientes, URLs, credenciais e mecanismo de aprovação não estão provisionados/validados. Fluxo futuro: build/testes do mesmo commit, deploy HML, aprovação, promoção rastreável para PRD, smoke test e rollback. Segredos devem residir nos GitHub Environments/secret manager com aprovação PRD. Nenhum deploy foi executado.
