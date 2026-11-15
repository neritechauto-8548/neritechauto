# Check-in — checkpoint final

- Referência: 1 PNG, 528×521, analisado visualmente; 0 PDFs. SHA-256 e caminho da origem em `inventario.csv`.
- Requisitos: 8/8 aprovados em `matriz-requisitos.csv`.
- A implementação expõe Recepção no menu, abre o seletor em overlay CDK, preserva foco, aceita Escape/X/backdrop e mantém a opção de agendamento desabilitada.
- Cinco encaminhamentos validados no Playwright autenticado: Diagnóstico, Orçamento, OS, Gestão do Pátio e checklist. O caminho legado `/recepcao/check-in` abre o seletor.
- Checklist: `origem=CHECK_IN` chega ao drawer de criação persistente existente. Playwright criou a inspeção #7 e um item `TESTE_MVP_CHECKIN_..._ITEM`, releu a lista após reload e o detalhe pela API.
- Banco: JDBC local `localhost:5434/nerisys`, schema `public`, PostgreSQL 15.4; usuário 14/empresa 12 confirmados. A inspeção #7 e seu item foram verificados diretamente no PostgreSQL. Evidência em `evidencias/postgresql-verificacao.txt`.
- Flyway: V364 (inspeções e itens) e V368 constam como sucesso; versão corrente 368. Nenhuma nova migration foi necessária para a tela seletora.
- Falha encontrada e corrigida: `GeneratedKeyHolder.getKey()` recebia todas as colunas do INSERT e lançava exceção ao criar inspeções. O serviço agora solicita só `id` nos INSERTs de inspeção, item e evidência. A criação integrada e persistência foram repetidas com sucesso.
- Validação final: `mvn -q -DskipTests compile` passou; teste Angular de rotas 1/1; Playwright real com 5 destinos, CREATE/READ de inspeção e item e 0 erros JavaScript; `yarn build` passou. Permanecem apenas avisos de budget SCSS em arquivos preexistentes de perfil e clientes.
- Comparação visual final: `REF-001-check-in.png`, viewport 528×521. Limites do painel (12,4,496×503) e dos seis cartões registrados em `playwright-resultado.json` coincidem com a referência. Estrutura, textos, ordem, foco hover e estado Em breve conferidos.
- PDFs/Jasper: não aplicável; a pasta de referência não contém PDFs.
- UPDATE/DELETE: não aplicáveis ao seletor; ele não edita nem remove registros. As inspeções e seus itens mantêm histórico do domínio. Os registros sintéticos permaneceram na empresa local autorizada.
- Nenhum commit foi realizado.
