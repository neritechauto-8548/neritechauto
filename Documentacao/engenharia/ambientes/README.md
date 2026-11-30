# Ambientes NERITECH AUTO

Estado em 29/11/2026. Esta documentação registra configuração local e itens ainda dependentes de infraestrutura. **Configurado** não significa **publicado**.

## Estado

| Ambiente | Configuração no repositório | Infraestrutura | Validação desta execução |
|---|---|---|---|
| DEV | Configurado; perfil Spring padrão `dev` | PostgreSQL local `localhost:5434/nerisys` | API iniciada em porta alternativa, readiness HTTP 200/UP; Flyway validou v384 |
| HML | Perfil, API CORS, exemplos e URLs propostos | Pendente: PostgreSQL, secrets, SMTP, Stripe, storage, domínio/DNS/TLS | Não operacional nem publicado |
| PRD | Perfil e Compose com variáveis explícitas `_PROD` | Infraestrutura existente não foi iniciada ou validada nesta execução | Não publicado nem validado |

O fiscal continua módulo do backend Spring Boot e usa o mesmo PostgreSQL/Flyway. Nenhum banco, serviço, container ou porta fiscal independente foi criado. `fiscal-service/` existente não foi removido ou alterado.

## Comandos DEV

```powershell
.\scripts\dev\verificar.ps1
.\scripts\dev\iniciar.ps1
# Encerrar somente processos registrados pelo iniciador
.\scripts\dev\parar.ps1
```

Se 8080 estiver em uso, `.\scripts\dev\iniciar.ps1 -SomenteBackend -Port 18080` valida/inicia apenas a API nessa porta. Não use porta alternativa para iniciar todos os frontends porque o proxy Angular usa a porta 8080.

Aplicações locais: Angular `http://localhost:4200`, Landing `http://localhost:3000`, Portal `http://localhost:3001`, Backoffice `http://localhost:3002`, API `http://localhost:8080/api`.

UI Mode Playwright DEV: `cd FrontEnd; npm run qa:ui:dev`. HML/PRD têm confirmação explícita e política de escrita definida em `PLAYWRIGHT.md`.

## Documentos

Consulte os documentos ao lado para arquitetura, ambientes, dados, integrações, segurança, deploy e QA. Exemplos `.env.*.example` não contêm credenciais funcionais. Domínios HML são proposta pendente de DNS e certificados.
