# Execução incremental e gates
A ordem oficial dos lotes L0–L10 deve ser obtida do plano vigente no Notion; abaixo está um mapa operacional de referência, não uma redefinição do plano aprovado.
- L0: pré-voo L0-E e baseline. Confirmar branch/SHA, worktree, stack, runtime, portas, API health, banco DEV, Flyway, fixtures, permissões, documentação e plano. Não imprimir segredos.
- L1: reconciliar inventário AS-IS/TO-BE, requisitos, contratos, componentes, estados e dependências; planejar mudanças mínimas.
- L2: gate obrigatório de identidade, autenticação, vínculo e autorização por objeto/oficina. Validar acesso negativo no backend e ausência de vazamentos antes de liberar dados. Não avançar fluxos de dados dependentes se falhar.
- L3–L8: executar os lotes funcionais exatamente na ordem e nos escopos do Notion. Para cada lote, reproduzir, implementar, testar, revisar UX e segurança, corrigir, documentar. Não inventar associação entre números e telas.
- L9–L10: seguir gates de integração, regressão, segurança, acessibilidade, documentação e homologação previstos no plano oficial. Se ordem oficial divergir deste mapa, seguir plano vigente sem remover gate de segurança.

## Unidade de trabalho
Inventariar rotas e contratos, regras, estados, campos, ações, permissões, tabelas, migrations, integrações e evidências. Registrar RF/RN/RNF → CA → CT → código → execução → evidência. Criar testes de reprodução antes de corrigir quando viável. Evitar refatorações amplas sem relação com requisito. Testar dependências compartilhadas do SaaS e confirmar compatibilidade. Não enfraquecer testes para obter verde.

## Gate por lote
Todos os critérios obrigatórios daquele lote aprovados; falhas corrigidas/retestadas ou explicitamente bloqueadas; evidência reproduzível com SHA e ambiente; nenhum vazamento de tenant; nenhum novo defeito bloqueante. Caso gate falhe, não liberar dependências; continuar trabalho independente seguro. Persistir checkpoint a cada lote, sem repetir casos aprovados sob o mesmo SHA e ambiente sem justificativa.
