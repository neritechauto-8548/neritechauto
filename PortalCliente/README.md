# Portal do Cliente — NERITECH AUTO

Aplicação externa para clientes, separada da autenticação de funcionários, construída em React 19 e Next.js 16. O Portal usa um BFF same-origin (`/api/portal/**`) para manter a credencial opaca em cookie HttpOnly e encaminhar as chamadas autenticadas ao backend Spring.

## Rotas

| Rota | Situação técnica |
| --- | --- |
| `/login` | Autentica conta externa do Portal e grava a credencial opaca em cookie HttpOnly. |
| `/inicio` | Shell autenticado e quantidade de veículos compartilhados na oficina ativa. |
| `/veiculos` | Lista paginada e filtrável de veículos autorizados. |
| `/consulta`, `/historico`, `/os/[id]` | Experiência legada; integrações permanecem separadas do login novo. |
| `/agendamentos`, `/servicos`, `/orcamentos`, `/documentos`, `/minha-conta` | Ainda não implementadas no Portal 2.0. |

O backend possui identidade externa, convites, sessão revogável, vínculos e projeção paginada de veículos. A migração de banco foi validada nos testes isolados com Testcontainers; o banco DEV não foi migrado nesta etapa. Consulte [INTEGRATION.md](./INTEGRATION.md) para contratos e limites atuais.

## Desenvolvimento

Requer Node.js 22 ou superior.

```bash
cd PortalCliente
npm ci
cp .env.example .env.local
npm run dev
```

Defina `PORTAL_BACKEND_URL` somente no servidor. Em produção, a integração exige HTTPS. Não configure tokens de autenticação no navegador nem utilize a sessão de funcionário.

## Validação local

```bash
npm run typecheck
npm run build
```

O CI específico em `.github/workflows/portal-cliente-quality.yml` executa instalação limpa, TypeScript e build. Os fluxos do Portal 2.0 ainda exigem testes de API e Playwright com autenticação real antes de qualquer parecer de homologação integral.
