# Playwright — execução e configuração

Esta configuração centraliza as suítes de `tests/`, perfis, autenticação, relatórios e execução pelo UI Mode. Os projetos são exibidos no Playwright Test UI por ambiente, perfil e navegador. As suítes usam `playwright/fixtures/index.ts`; HML/PRD bloqueiam métodos HTTP que escrevem e também protegem chamadas feitas por `page.request` e pelo fixture `request`.

## Abrir a interface

Execute na pasta `FrontEnd`:

```powershell
yarn qa:ui
yarn qa:ui:dev
yarn qa:ui:hml
yarn qa:ui:prd
```

`qa:ui` abre todos os projetos e deixa selecionar ambiente, perfil, navegador, diretório, cenário e tags na interface oficial do Playwright. Os comandos `qa:ui:dev`, `qa:ui:hml` e `qa:ui:prd` abrem o projeto Chromium do ambiente selecionado. Em DEV, inicie a aplicação local em `127.0.0.1:4200` e a API em `127.0.0.1:8080` antes de executar cenários autenticados.

HML requer confirmação explícita no processo PowerShell, após confirmar os endereços e segregação do banco:

```powershell
$env:PLAYWRIGHT_HML_CONFIRMED = '1'
yarn qa:ui:hml
```

Testes que escrevem em HML permanecem excluídos por padrão. Só os habilite após autorizar e confirmar dados segregados:

```powershell
$env:PLAYWRIGHT_HML_WRITES = '1'
yarn qa:hml
```

PRD é desabilitada por padrão; requer URL oficial explícita e confirmação. A seleção fica limitada à tag `@readonly`, com uma segunda barreira no fixture que interrompe escritas:

```powershell
$env:PLAYWRIGHT_PRD_URL = 'https://endereco-oficial-confirmado'
$env:PLAYWRIGHT_PRD_CONFIRMED = '1'
yarn qa:ui:prd
```

Não configure a URL de PRD antes da confirmação operacional do endereço oficial e da conta somente leitura.

## Credenciais e sessões

Nenhuma senha está no repositório. Credenciais podem ser definidas como variáveis de ambiente ou em `.env.test.local` (arquivo ignorado pelo Git). O setup reconhece:

- `PLAYWRIGHT_DEV_ADMIN_USER` e `PLAYWRIGHT_DEV_ADMIN_PASSWORD` (compatibilidade: `NERITECH_TEST_USERNAME` e `NERITECH_TEST_PASSWORD`, somente em DEV/admin).
- `PLAYWRIGHT_DEV_OPERADOR_USER/PASSWORD`, `PLAYWRIGHT_DEV_EMPRESA_A_USER/PASSWORD`, `PLAYWRIGHT_DEV_EMPRESA_B_USER/PASSWORD`.
- Os mesmos nomes com prefixo `PLAYWRIGHT_HML_` para HML e `PLAYWRIGHT_PRD_READONLY_USER/PASSWORD` para PRD.

O arquivo `.env.test.local` é lido por uma lista permitida de nomes de variáveis. O login é real; após autenticação, empresa e token são verificados antes de gravar o estado em `playwright/.auth/{ambiente}-{perfil}.json`. Esses arquivos são ignorados e não devem ser adicionados ao Git. Se as credenciais ou o ambiente estiverem indisponíveis, o projeto de setup fica ignorado e as suítes dependentes não executam. No UI Mode, selecione o projeto setup e execute-o antes das suítes dependentes quando o Playwright pedir.

Os perfis são separados em projetos para impedir que selecionar uma suíte execute autenticação de outro ambiente. DEV/admin executa a suíte geral; operador filtra cenários `@permissions`; empresa A/B filtra `@multiempresa`; PRD só seleciona `@readonly`.

## Comandos

Os scripts `qa:*` estão no `package.json`. Exemplos:

```powershell
yarn qa:list
yarn qa:all
yarn qa:smoke
yarn qa:regression
yarn qa:clientes
yarn qa:oficina
yarn qa:security
yarn qa:multiempresa
yarn qa:landing
yarn qa:failed
yarn qa:report
```

Os módulos sem cenários reais permanecem vazios com marcador e seus scripts servem como filtro por tag; não há testes artificiais para fazê-los passar. `qa:landing` inicia o servidor Next isolado em `landpage/`, usa API indisponível e mocks locais. O relatório HTML, JSON e JUnit vai para `playwright/reports/`; capturas, traces e vídeos ficam fora dos fontes em `playwright/results/`.

## Tags oficiais

Tags nativas Playwright: `@smoke`, `@navigation`, `@crud`, `@forms`, `@business`, `@integration`, `@permissions`, `@multiempresa`, `@security`, `@visual`, `@responsive`, `@a11y`, `@resilience`, `@e2e`, além de `@regression`, `@critical`, `@readonly`, `@write` e `@api`. Há tags de módulo (`@oficina`, `@clientes` etc.) para os scripts correspondentes. A classificação atual foi feita por leitura dos títulos/cenários; revise tags ao criar ou alterar cobertura. Escritas são a opção padrão; `@readonly` foi aplicado apenas a cenários identificados como leitura.

## Proteção e limitações

- HML/PRD só liberam `GET`, `HEAD` e `OPTIONS` no tráfego da página e nos fixtures API. Testes marcados `@write` não são selecionados nesses ambientes por padrão. Relatórios que ainda fazem login dentro do próprio cenário também usam `@legacy-auth` e ficam fora de HML/PRD até migrarem para a sessão central.
- O setup de autenticação realiza somente login e não é executado para perfis sem confirmação/credenciais.
- Os testes DEV que criam dados devem usar identificadores `TESTE_MVP_*` exclusivos e remover apenas os próprios registros. Não há limpeza global do banco configurada.
- Não há servidor local ativo confirmado neste checkout; validações de navegação/CRUD dependem da aplicação, backend, DB exclusivo para testes e usuários indicados.
- A factory `playwright/factories/dados-sinteticos.ts` gera dados de identificação plausíveis para cenários, sem criá-los no banco automaticamente. Os testes antigos ainda precisam migrar para a factory conforme forem revisados.

## Novo cenário

Crie o `.spec.ts` sob módulo/tela em `tests/`, importe `test` e `expect` de `playwright/fixtures/index.ts`, agrupe cenários com `test.describe`, use nome de cenário em português e declare `@readonly` somente se a leitura estiver comprovada. Use `testInfo.outputPath()` para arquivos específicos de um cenário, evite esperas fixas e nunca grave credenciais, tokens ou estado de sessão em arquivos rastreados.
