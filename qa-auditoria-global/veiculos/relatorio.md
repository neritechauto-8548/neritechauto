# Gestão de Veículos da NERITECH AUTO

## Implementação local

- A consulta veicular que continha uma credencial no código e retornava dados
  simulados foi removida. A rota legada de placa agora consulta a oficina
  autenticada. O cadastro também consulta chassi internamente.
- A listagem passou a usar uma API paginada, com filtros combinados, ordenação
  e pesquisa parametrizada. O endpoint anterior atende seus consumidores
  existentes. A exportação percorre as páginas do filtro ativo.
- O cadastro aceita marca, modelo, versão e anos informados manualmente.
  Combustível, cor e anos podem ser preenchidos conforme disponibilidade.
  A seleção de catálogo valida o vínculo entre marca, modelo e ano.
- Placa, chassi e RENAVAM são validados e normalizados quando informados.
  A placa segue obrigatória. As escritas de veículos são serializadas na
  empresa para aplicar as regras de duplicidade inclusive em cadastros
  simultâneos feitos pelo serviço.
- A edição verifica a versão carregada pelo Angular. Transferência de
  proprietário registra os identificadores dos clientes e o usuário
  responsável. A resposta do histórico entrega a data e o evento.
  Atendimentos e documentos anteriores continuam vinculados a seus registros.
- O cadastro e a edição registram leituras de quilometragem. Reduções
  exigem justificativa. A exclusão física é bloqueada quando há histórico ou
  vínculos operacionais nas tabelas consultadas. O fluxo orienta a inativação.
- A foto da oficina fica separada do catálogo. Upload valida formato, tamanho
  e dimensões. A foto gravada é redimensionada e reencodada. Enquanto a origem
  e a correspondência do catálogo estiverem pendentes, a tela usa um
  placeholder neutro onde não há foto própria disponível.

## Migração e arquivos

A migração `V372__integridade_e_historico_cadastro_veiculos.sql` acrescenta
campos manuais, índices de consulta e tabelas de histórico com chaves
compostas por veículo e empresa. A numeração segue a última versão da branch
em Git e evita colisão com a série histórica.

Componentes principais em `FrontEnd/src/app/routes/veiculo/`, contrato e
serviços em `backend/src/main/java/com/neritech/saas/veiculo/`, testes em
`backend/src/test/java/com/neritech/saas/veiculo/`. A matriz de aceite fica
em `matriz.md`.

## Provedores avaliados

| Provedor | Evidência | Decisão |
| --- | --- | --- |
| Fundação FIPE | A consulta oficial cobre carros e utilitários, motos e caminhões. A Fundação informa que não oferece API. [Consulta oficial](https://fipe.org.br/pt-br/indices/veiculos) | Referência para consulta manual. |
| Carpedia | A API v2 oferece catálogo e consultas por credencial. Os termos exigem licença própria para guardar e reutilizar o catálogo. As imagens são identificadas como ilustrações geradas por IA. [API v2](https://www.carpedia.com.br/desenvolvedores/docs) · [Termos](https://www.carpedia.com.br/termos) | Candidato de dados técnicos condicionado a contrato. As imagens disponíveis não atendem ao requisito de fotografia real. |
| FIPE API Brasil | A documentação sinaliza mídia opcional nos planos pagos. Uma foto pode representar a família e não garante ano, cor ou versão. [Documentação do provedor](https://fipeapibrasil.com.br/docs) | Candidato a mídia complementar após confirmação da licença comercial de cada origem e da correspondência por geração. |
| Placadata | A API documenta consultas autenticadas por placa, com ficha técnica e galeria. [Documentação do provedor](https://placadata.com/docs/) | Consulta pontual depende de credencial e autorização para a finalidade. A documentação consultada não comprova autorização para reconstruir um catálogo. |

A carga externa depende de autorização comercial comprovada e de credenciais.
Foram importadas zero marcas, zero modelos, zero versões e zero imagens nesta
rodada. A cobertura de imagens externas comprovada é 0%. Os preços e limites
efetivos dependem do plano ou proposta aplicável ao produto. A credencial
retirada do código ativo precisa ser revogada ou rotacionada no fornecedor.
Ela pode permanecer no histórico do Git.

## Evidências locais

- Backend. O Maven compilou o código e executou 25 testes focalizados com zero
  falhas, zero erros e zero ignorados. Três testes usaram PostgreSQL 16 real
  em uma instância isolada. A migração V372 aplicou os campos e as tabelas de
  histórico. Os testes confirmaram cadastro manual, filtros e duas páginas,
  leitura restrita à oficina, transferência, correção de quilometragem,
  bloqueio da exclusão e auditoria da exclusão permitida.
- Frontend. Os 17 testes focalizados com Angular e Chrome Headless passaram.
  O build de desenvolvimento foi executado com a configuração do projeto.
- Navegador. O Playwright usou login real de teste no Chromium, uma oficina
  fictícia e o PostgreSQL isolado. O teste final passou após cadastrar,
  recarregar, pesquisar, editar a versão e excluir o veículo. A primeira
  execução no build tipográfico detectou espera no carregamento do cliente
  ao editar. A edição passou a usar o vínculo retornado no próprio cadastro.
  As três capturas ficam em `FrontEnd/test-results/veiculos-e2e/` e registram
  o botão Salvar dentro do drawer em 320, 768 e 1440 px. O teste confirmou o
  peso tipográfico da pesquisa e do campo de marca com negrito ativado.
- Logs. O resultado do Chromium está em `FrontEnd/test-results/veiculos-e2e.log`.
  O resultado do Maven está em `backend/target/veiculos-validacao-final.log`
  e a aplicação da migração em `backend/target/veiculos-postgres.log`.

A matriz registra 12 de 27 critérios aprovados (44,4%), 12 parciais e 3
pendentes. Os aprovados têm o mesmo peso no cálculo.

## Pendências de aceite

- Contratar ou obter autorização documentada para o catálogo, o armazenamento
  de dados e as fotografias reais. A validação da quantidade e da
  correspondência das imagens depende dessa carga.
- Cobrir o cadastro sem placa, a pesquisa de RENAVAM conforme permissão e
  as demais regras de propriedade, quilometragem e manutenção do roteiro.
- Validar com autenticação real a matriz completa de papéis e o isolamento
  em todos os endpoints. Exercitar ainda as integrações de agenda, check-in,
  OS, clientes e CRM, além de inativação e todos os vínculos que impedem
  exclusão física.
- Executar o zoom de navegador de 200%, a avaliação WCAG 2.2 AA e testes de
  concorrência e volume. A evidência atual é focalizada no módulo.
