# Fiscal integrado

O fiscal continua no backend principal Spring Boot, PostgreSQL principal do ambiente e sequência Flyway compartilhada. Não foi criado ou iniciado serviço, banco, container, porta ou subdomínio fiscal.

A revisão desta tarefa não validou credenciais/provedores fiscais existentes nem segregou certificados e tokens em secret stores. Antes de HML/PRD, confirme sandbox fiscal para DEV/HML, certificado e autorização para PRD, endpoints e armazenamento por ambiente. Bloqueie emissão real em ambientes inferiores no próprio backend.
