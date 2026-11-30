# Playwright por ambiente

O projeto Playwright existente já possui comandos `qa:ui:dev/hml/prd` e `qa:dev/hml/prd`. HML exige `PLAYWRIGHT_HML_CONFIRMED=1`; gravações exigem também `PLAYWRIGHT_HML_WRITES=1`. PRD exige confirmação explícita e é somente leitura. Não contorne esses gates nem inclua operações destrutivas/cobranças em PRD.

Comandos UI: `cd FrontEnd; npm run qa:ui:dev`, `npm run qa:ui:hml`, `npm run qa:ui:prd`. DEV é a opção segura padrão. HML/PRD ainda dependem de URL, conta de teste, sessão separada e infraestrutura acessível. UI Mode não foi executado nesta validação.
