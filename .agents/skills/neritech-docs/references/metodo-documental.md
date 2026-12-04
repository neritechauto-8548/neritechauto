# Método documental, Notion, ADR e continuidade
Escolha formato Diátaxis: tutorial para aprendizagem; guia para tarefa; referência para consulta objetiva; explicação para entendimento. Fonte: https://diataxis.fr/. Use linguagem objetiva, títulos localizáveis, exemplos fictícios, tabelas de decisão, diagramas C4/Mermaid/ER/estado/sequência quando agreguem compreensão (https://c4model.com/ e https://mermaid.js.org/). Rotule arquiteturas propostas vs atuais. Use OpenAPI para contratos, sem inventar endpoints.
## Notion
1. Localize raiz oficial, capítulo e checkpoint; leia conteúdo, páginas relacionadas e links. Confirme ID, visibilidade, versão e se conteúdo foi truncado. Nunca use páginas antigas como autoridade sem revisão.
2. Preserve IDs, conteúdo relevante, histórico, estrutura e links. Faça edição localizada e idempotente: procure a mesma regra/ADR por ID/título antes de inserir. Use comparação com versão lida para não sobrescrever mudanças concorrentes.
3. Revise fatos, segurança, aplicabilidade e clareza. Registre fontes, status e data. Não publique decisão pendente como aprovada.
4. Atualize página existente e releia; confirme blocos efetivamente salvos, sem inventar persistência. Atualize checkpoint existente. Não altere página só para teste.
5. Se acesso indisponível, produza rascunho identificado com destino, evidências e pendência de sincronização; informe o que não pôde ser consultado. Não declare Notion atualizado.
## Rastreabilidade
Requisito → regra → tela → API → entidade → migration/tabela → código → teste → evidência → homologação. Preserve IDs. Cite link Notion, data, arquivo/linha, commit SHA imutável, endpoint, teste e resultado efetivo, ambiente e versão. Separe evidência histórica, estática, simulação e execução. Não faça inferência de cobertura com build verde.
## ADR
ID, título, data, status, problema, contexto, alternativas, decisão/justificativa, consequências positivas/negativas, riscos, impactos, dependências, fontes, aprovação comprovada. Relacione ADR substituída sem apagar histórico. Proposta não é decisão.
## Checkpoint
Registre alvo, último item, páginas e IDs, fonte/SHA, evidências, especialistas, decisões, lacunas/bloqueios, próxima atividade e data. Ao retomar, confirme mudanças desde o SHA registrado e execute apenas pendências pertinentes; não reinicie. Rascunho local temporário não é fonte oficial e não deve virar documentação duplicada.
## Eficiência
Carregue metadados/roteamento antes de referências extensas; reutilize evidência válida e evite consulta global do repositório/Notion, instalação repetida, suites completas e relatórios burocráticos. Se tarefa simples, escreva somente o necessário. Se revisão normativa ou versão de tecnologia for material, verifique fontes oficiais atuais e data.
