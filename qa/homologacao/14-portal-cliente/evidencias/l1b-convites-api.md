# Evidência L1-B — autorização, convite e ativação

- **Data:** 07/12/2026 UTC.
- **Escopo:** emissão interna com JWT real de colaborador, autorização por função/empresa, outbox criptografado, validação e ativação do convite.
- **Comando:** `bash scripts/dev/test-backend.sh -Dtest=PortalConviteIntegrationTest`.
- **Resultado:** 2 testes passaram, 0 falhas e 0 erros. Flyway aplicou V387 somente no PostgreSQL efêmero Testcontainers.
- **Verificações:** administrador emite convite somente quando e-mail e versão correspondem ao cliente; papel LEITOR recebe 403; ID de cliente de outro tenant recebe 404; versão desatualizada recebe 409; e-mail diferente do contato principal recebe 422; resposta administrativa não expõe token/senha; e-mail/link são guardados somente cifrados em AES-GCM no outbox; validação informa `ATIVAR` sem consumir; ativação armazena senha com Argon2id, ativa vínculo, consome convite e cria sessão.
- **CT aprovados:** CT-ID-004, CT-ID-005, CT-ID-006, CT-ID-007.
- **Pendentes neste fluxo:** despacho real de e-mail; expiração/revogação; concorrência de consumo; convite aceito por conta já existente; jornada do link via navegador Playwright.
- **Limites:** nenhum e-mail foi enviado. Os testes usaram e-mails `example.invalid` e banco efêmero. DEV continua em V386.
