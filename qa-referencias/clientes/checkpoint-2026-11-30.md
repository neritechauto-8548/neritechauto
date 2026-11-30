# Checkpoint de homologação — Gerenciamento de Clientes

**Data:** 30/11/2026
**Situação:** **NÃO HOMOLOGADO — COM PENDÊNCIAS**

## Evidências concluídas

- Auditoria de rotas, listagem, controller e serviços de cliente, contatos, veículos, documentos e exclusão.
- Corrigida a hidratação complementar da listagem: no desktop, contatos e veículos só são consultados quando suas colunas estão visíveis; no layout compacto, continuam disponíveis para os cartões.
- Falhas ao carregar contatos/veículos deixaram de parecer ausência de dados: a linha identifica a falha e a tela emite um toast global.
- Frontend: npx ng build --configuration=development passou. Foram exibidos avisos preexistentes de @import Sass e do pacote baseline-browser-mapping.
- Suíte unitária Angular final: 292 passaram e 11 falharam em 303. Os quatro testes novos da listagem passaram (4/4) e o teste de Indicadores de Clientes, após corrigir sua preparação de datas, passou na suíte.
- Backend: mvn -DskipTests compile passou no ambiente de desenvolvimento.
- CORS: preflight OPTIONS para a origem isolada de teste http://127.0.0.1:4201 respondeu 200.

## Bloqueios de homologação

1. A autenticação de teste no backend isolado respondeu 403 para POST /api/auth/login. O setup Playwright parou antes de abrir e validar a tela; nenhum fluxo de cliente foi homologado.
2. Os testes Maven não iniciaram: Maven não conseguiu baixar maven-surefire-plugin:3.1.2 por erro TLS de certificado (PKIX path building failed). A verificação não desativou validação TLS.
3. Testes de integração PostgreSQL não foram executados: a suíte protege o banco de desenvolvimento e exige um banco com nome test ou sufixo _test; Docker não estava disponível para provisionar um banco isolado.
4. A especificação exige validação ponta a ponta de operações, permissões, isolamento multiempresa, exportações, acessibilidade e resoluções. Sem sessão autenticada e banco isolado, esses critérios permanecem sem evidência.
5. A árvore de trabalho contém alterações preexistentes em vários produtos e módulos. Nenhum arquivo foi revertido, nenhum dado foi alterado; as alterações alheias estão excluídas do commit desta entrega.

As 11 falhas restantes são: AUTH-001/login, BaseUrlInterceptor, hierarquia da navegação lateral, duas verificações do PermissaoService ADM-006, rotas ADM-006, rotas de agendamento, rotas de PDV, rotas de recepção e dois testes de StartupService sem provider de tradução. Não são falhas da listagem de clientes.

## Próximo passo necessário

Corrigir/diagnosticar o 403 do login no ambiente DEV, disponibilizar um PostgreSQL isolado de testes e garantir acesso ao artefato Maven via cadeia de certificados confiável. Então executar testes unitários, integração e Playwright com dados sintéticos rastreáveis e limpeza garantida. Somente após essa rodada atualizar esta situação para homologada.
