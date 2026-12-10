# Aplicabilidade das 42 seções — SIT-E02

Estas 42 seções são uma metodologia de homologação, não 42 novos controles de produto. Os critérios que incidem no cabeçalho, rodapé e Design System estão ligados aos identificadores canônicos LP/DS já contabilizados em `matriz-rastreabilidade.csv`. Não há IDs duplicados nem incremento artificial do denominador.

| Seção | Tema | Aplicabilidade em SIT-E02 | Recorte e controles mapeados |
| ---: | --- | --- | --- |
| 01 | Identificação da atividade | Aplicável | Alvo, branch, SHA base, ambiente e limites no relatório; `L-15.01`, `L-15.04`. |
| 02 | Perfil profissional | Aplicável | Revisão UX/UI, Next/React, acessibilidade e QA registrada na execução; `L-15.01`. |
| 03 | Diretrizes de execução | Aplicável | DEV, branch correta, escopo limitado e alterações alheias preservadas; `L-15.01`, `L-15.04`. |
| 04 | Ambiente DEV | Aplicável | Build isolado e preview local em DEV; falha HMR de `:3000` anotada, sem HML/PRD; `L-15.01`, `L-15.04`. |
| 05 | Engenharia reversa | Aplicável | `ReferenceHeader`, `SiteHeader`, `ReferenceFooter`, `SiteFooter`, rotas, CSS, tema, fontes e dependências; `L-11.01`–`L-12.04`, `LP-03.02`. |
| 06 | Inventário de funcionalidades | Aplicável | Navegação, destinos, menu, theme picker, links jurídicos e Blog legado; `L-11.01`–`L-11.04`, `LP-02.03`, `LP-09.01`–`LP-09.04`. |
| 07 | Matriz de rastreabilidade | Aplicável | 76 identificadores únicos, critérios, aplicabilidade, status e evidência; `L-15.01`–`L-15.04`. |
| 08 | Regras de negócio de oficinas | Não aplicável | SIT-E02 não altera funcionalidades, regras automotivas, ofertas ou conteúdo comercial. |
| 09 | Validação individual de campos | Não aplicável | Nenhum formulário/campo de negócio foi alterado; `teste-gratis` permanece fora do escopo individual. |
| 10 | Máscaras e documentos brasileiros | Não aplicável | Nenhum dado/documento de negócio é inserido ou formatado pelo chrome. |
| 11 | CRUD | Não aplicável | O cabeçalho/rodapé não oferece CRUD. |
| 12 | Botões e ações | Aplicável | Links, CTA, theme picker e menu testados quanto a destino/estado/foco; `L-11.01`–`L-11.04`, `L-13.04`, `L-16.01`–`L-16.04`, `LP-02.03`. |
| 13 | Pesquisa, filtros e tabelas | Não aplicável | Não há pesquisa, filtros ou tabelas no chrome compartilhado. |
| 14 | Status e ciclo de vida | Não aplicável | Nenhum registro ou status de negócio é criado/alterado. |
| 15 | Fluxos entre módulos | Aplicável, limitado | O link Entrar foi conferido para o destino SaaS DEV; não houve login ou sessão autenticada; `L-11.01`, `L-11.04`, `LP-02.03`. |
| 16 | Jornadas ponta a ponta | Aplicável, limitado | E2E cobre navegação, tema, menu, links e rotas auxiliares; não cobre trial, autenticação ou aquisição; `L-11.04`, `L-13.04`, `L-16.01`–`L-16.04`, `LP-02.03`, `LP-11.01`. |
| 17 | Impactos em módulos dependentes | Não aplicável | Nenhum módulo/contrato foi alterado; somente o href DEV de Entrar foi validado em seção 15. |
| 18 | Integridade transacional | Não aplicável | Não há mutação/transação no escopo. |
| 19 | Backend | Não aplicável | Nenhuma API ou serviço backend foi alterado/invocado como parte da aprovação do chrome. |
| 20 | APIs | Não aplicável | Nenhum contrato de API foi alterado. |
| 21 | PostgreSQL e Flyway | Não aplicável | Sem alteração ou acesso ao banco/migrations. |
| 22 | Arquitetura e qualidade de código | Aplicável | Componentes compartilhados, remoção de módulos exclusivos do Blog, build/typecheck e dependências; `L-02.01`–`L-02.04`, `L-12.01`–`L-12.04`, `LP-11.02`, `LP-11.03`. |
| 23 | Segurança da informação | Não aplicável no nível de segurança do produto | Sem autenticação, autorização, API, sessão ou dados pessoais alterados; destino do link externo limitado ao teste de navegação DEV. Não é auditoria de segurança do Site. |
| 24 | Usuários, cargos e permissões | Não aplicável | Nenhum usuário, cargo ou permissão foi alterado/testado. |
| 25 | Isolamento multiempresa | Não aplicável | Nenhum dado/tenant foi acessado ou alterado. |
| 26 | LGPD e auditoria | Não aplicável | Nenhum dado pessoal, consentimento ou trilha foi alterado; textos jurídicos preservados. |
| 27 | UX/UI e Design System | Aplicável | Tokens, chrome compartilhado, navegação, iconografia, temas, composição e capturas; `L-01.*`–`L-05.*`, `L-08.*`–`L-12.*`, `L-16.*`, `LP-02.03`, `LP-03.02`–`LP-03.04`, `LP-11.*`. |
| 28 | Tipografia e negrito | Aplicável | Inter/Manrope, hierarquia e rótulos; revisão ampliada de texto/AT ainda pendente em `L-06.04`, `L-14.04`. |
| 29 | Formulários, modais e drawers | Não aplicável | Não há formulário ou modal no chrome; menu móvel tem controles próprios cobertos em navegação/acessibilidade. |
| 30 | Feedback e estados da interface | Aplicável | Hover, pressed, foco, ativo, tema, abertura/fechamento do menu; estados de dados ficam fora; `L-04.*`, `L-08.04`, `L-13.04`, `L-16.*`. |
| 31 | Responsividade | Aplicável | 9 páginas × 8 larguras; sem overflow horizontal; zoom real segue pendente; `L-05.04`, `L-06.04`, `L-07.*`, `L-10.*`, `L-16.*`, `LP-11.04`. |
| 32 | Acessibilidade | Aplicável | Axe em quatro combinações, teclado, foco, nomes e alvos táteis; leitor de tela e zoom real pendentes; `L-04.04`, `L-06.04`, `L-09.*`, `L-11.*`, `L-14.04`, `L-16.04`, `LP-09.04`, `LP-11.04`. |
| 33 | Performance | Aplicável, limitado a ativos do chrome | Fontes são locais e não foram introduzidos assets externos; não houve budget/captura Lighthouse ou Core Web Vitals para esta etapa. Não se declara homologação global de performance; evidência de origem em `evidencias/ativos-e-licencas.md`, ligada a `LP-03.04` e `LP-11.02`. |
| 34 | Integrações externas | Aplicável, bloqueio delimitado | Nenhuma integração de mensagem foi executada; LP-09.02/09.04 dependem do WhatsApp oficial e permanecem bloqueados. |
| 35 | Relatórios, impressão e exportação | Não aplicável | O chrome não oferece relatório, impressão ou exportação. |
| 36 | Playwright — autenticação e organização | Não aplicável para autenticação | Playwright foi usado anonimamente; SIT-E02 não exige login/sessão. A rota externa de Entrar foi verificada, sem autenticar. |
| 37 | Seleção de testes automatizados | Aplicável | Playwright para navegação/temas/responsividade/Blog e axe para chrome; unit/integration sem scripts ou contratos neste escopo; `L-15.04`. |
| 38 | Massa de dados e cenários negativos | Não aplicável | Nenhum registro ou massa sintética foi necessária. Cenários locais de preferência indisponível/storage bloqueado foram testados no tema. |
| 39 | Ciclo de correção e regressão | Aplicável | Correções nos estilos/consolidação e reteste final 147/147; screenshots baseline/atuais; `L-12.04`, `L-15.04`, `LP-03.04`. |
| 40 | Evidências e relatórios | Aplicável | JSON Playwright, axe, capturas, relatório, matriz, licenças e limites registrados; `L-15.02`, `L-15.03`. |
| 41 | Critérios de homologação e checkpoint | Aplicável | Denominador explícito, status pendentes/bloqueados e checkpoint atualizado; 91,18%; `L-15.01`, `L-15.04`. |
| 42 | Relatório final, parecer e commit | Aplicável | Relatório final e commit/push ficam documentados com o status parcial, sem declarar encerramento ou avanço. |

## Resultado do recorte metodológico

A SIT-E02 cobre métodos de análise do chrome, componentes compartilhados, validação visual, navegação, tema, responsividade, acessibilidade e evidência. Operações de negócio, backend, autenticação, banco, permissão e dados permanecem fora. Nenhuma seção metodológica foi transformada em uma duplicata dos 76 controles canônicos. As lacunas humanas de acessibilidade e o bloqueio LP-09 continuam refletidos nos controles aplicáveis da matriz e no percentual.
