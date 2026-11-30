# NERITECH AUTO Backoffice

Aplicação React independente do SaaS Angular, da Landing Page e do Portal do Cliente. Utiliza Next.js App Router, TypeScript strict, Tailwind CSS 4, padrões de componentes shadcn/ui, TanStack Query/Table, React Hook Form, Zod e ícones Tabler.

## Fundação disponível

- Login administrativo independente com senha + TOTP MFA.
- Sessão curta em cookie `HttpOnly`, `SameSite=Strict`, hash do token persistido e revogação no logout.
- Perfis/permissões normalizados no PostgreSQL e verificados no servidor.
- Dashboard com contagens reais de empresas.
- Listagem pesquisável e paginada de empresas.
- Base relacional do catálogo global, listagens administrativas e consultas autenticadas para o SaaS. Registros servidos ao SaaS precisam estar aprovados e vir de uma fonte com licença validada.
- Módulos previstos ficam visualmente marcados como fases futuras enquanto suas APIs não estiverem prontas.

## Inicialização local

1. Configure o PostgreSQL da aplicação e execute o backend normalmente. A migration `V374__fundacao_backoffice.sql` cria as estruturas administrativas.
2. Gere três chaves distintas com 32 bytes aleatórios em Base64: `BACKOFFICE_JWT_SECRET`, `BACKOFFICE_MFA_AES_KEY` e `BACKOFFICE_AUDIT_HMAC_KEY`. Não reutilize a chave JWT do SaaS.
3. Para criar o primeiro superadministrador, configure externamente `BACKOFFICE_BOOTSTRAP_NAME`, `BACKOFFICE_BOOTSTRAP_EMAIL`, `BACKOFFICE_BOOTSTRAP_PASSWORD` (14 ou mais caracteres) e `BACKOFFICE_BOOTSTRAP_TOTP_SECRET` (segredo TOTP em Base32) antes de iniciar o backend. O segredo TOTP também é criptografado antes da gravação. Sem essas variáveis, nenhum administrador padrão é criado.
4. Em desenvolvimento, mantenha `BACKOFFICE_COOKIE_SECURE=false` e `BACKOFFICE_ORIGIN=http://localhost:3001`. Em HML/PRD, use HTTPS, `BACKOFFICE_COOKIE_SECURE=true` e a origem exata do ambiente.
5. Copie `.env.example` para `.env.local` somente se precisar alterar `NEXT_PUBLIC_BACKOFFICE_API_URL` (padrão `http://localhost:8080`).
6. Execute `npm install` e `npm run dev`. A aplicação fica em `http://localhost:3001`.

As chaves TOTP e AES são necessárias para validar sessões já criadas. Proteja-as no gerenciador de segredos do ambiente e inclua sua rotação no processo de recuperação. Não guarde cópias de senhas ou segredos dentro do repositório.

## Perfis administrativos

`/usuarios/perfis` consulta, em modo somente leitura, os perfis e permissões relacionais definidos em `perfis_backoffice`, `permissoes_backoffice` e `perfis_permissoes_backoffice`. A consulta requer `usuarios.visualizar`. A atribuição de perfis é feita na gestão de administradores e é restrita a superadministradores; exige senha, novo código MFA e justificativa, é auditada e impede autogerenciamento e remoção do último superadministrador ativo.

## Testes

- `npm run typecheck`
- `npm run lint`
- `npm run test:e2e` inicia o Backoffice na porta local 3101 e executa os cenários de `FrontEnd/tests/16-backoffice/`.
- `npm run test:e2e:ui` abre a interface oficial do Playwright para os mesmos cenários.
- No backend: `mvn -Dtest=BackofficeTokenServiceTest,BackofficeMfaServiceTest test`.

Os testes Playwright da fundação cobrem validações locais do formulário. Fluxos com persistência, MFA, Stripe e catálogo necessitam do backend e serão adicionados com suas respectivas fases.

## Catálogo automotivo

A migration `V375__catalogo_automotivo_global.sql` mantém o catálogo global separado dos cadastros de veículos das oficinas. Ela cria estruturas para tipos, marcas, modelos, versões, anos-modelo, preços FIPE por competência, importações e metadados de imagens. A lista de tipos é apenas a taxonomia identificada pela fonte; não representa marcas ou modelos carregados.

A fonte Parallelum está registrada como terceiro e com licença `PENDENTE`. Não há carga automática nem consulta externa até a validação de licença, armazenamento e redistribuição. A API consumida pelo SaaS só retorna marcas, modelos e anos-modelo aprovados e de fontes validadas.

Administradores com `catalogo.editar` podem registrar a avaliação de licença no painel do catálogo. A revisão exige URL HTTPS dos termos, decisão (`VALIDADA` ou `RECUSADA`), justificativa e nova autenticação por senha e MFA; o registro é versionado para detectar concorrência e gravado na auditoria global. Validar a licença é uma declaração do responsável: não verifica automaticamente o contrato, não consulta a fonte e não inicia importação. A migration `V381__revisao_licenca_fontes_catalogo.sql` adiciona os metadados da avaliação sem alterar os dados já importados.

## Dashboard e fórmulas temporais

O dashboard permite agrupar cadastros (`empresa.data_cadastro`) e recebimentos (`pagamentos_assinaturas.valor`, status `PAGO`, moeda `BRL`) por dia (30 dias), semana (12 semanas), mês (12 meses) ou ano (5 anos), além de comparar o conjunto de buckets selecionado com o mesmo número de buckets imediatamente anterior. A receita é filtrada e agrupada em `America/Fortaleza`; moedas diferentes não são convertidas e as séries não representam projeções. Quando o intervalo anterior não teve movimentos, a interface informa que não há base percentual. A migration `V382__indice_recebimentos_dashboard.sql` adiciona um índice parcial para a consulta de pagamentos liquidados em BRL.

O CSV da central de relatórios é construído somente com os dados agregados já consultados, registra a seção exportada em `auditoria_backoffice` e prefixa células textuais iniciadas por caracteres de fórmula com apóstrofo para evitar execução ao abrir a planilha. A série de receita inclui moedas separadas e usa competência mensal em `America/Fortaleza`; não faz conversão cambial.
