# PRD

O profile Spring é `prod`. O arquivo `environments/prd/.env` permanece sem banco, credenciais e segredos de produção. Não há deploy, inicialização, migration, emissão fiscal real, pagamento real ou teste de escrita habilitados nesta reorganização.

Provisionamento de produção exige segredos exclusivos, banco exclusivo, SSL com verificação de certificado, revisão de segurança e fluxo de release próprio. Nenhum segredo DEV deve ser reutilizado.
