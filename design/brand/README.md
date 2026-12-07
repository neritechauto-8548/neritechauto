# NERITECH AUTO — Identidade visual

Fonte versionada de ativos de marca, separada do código das quatro aplicações. O [Design System oficial no Notion](https://app.notion.com/42501fd65a9c81ae85f6f094ace17764) continua sendo a fonte oficial de decisões e documentação.

## Estado atual
- Candidato visualmente aprovado: 03C — Transição, composição B — Essential.
- Validação técnica parcial: QA-BRAND-03C-01.
- **NO-GO para substituição dos ativos existentes.** Manrope 700 em curvas, revisão óptica, validação completa e anterioridade jurídica pendentes.
- Este diretório não é consumido automaticamente por nenhuma aplicação.

## Organização
```
design/brand/
  README.md
  v0.1.0-candidate/
    manifest.json
    source/
      symbols/       # SVGs do símbolo
      lockups/       # composições editáveis, não homologadas
    qa/              # evidências e verificação reproduzível
    typography/      # instruções e licença de referência
```

Versões futuras: após autorização e homologação, criar uma versão estável com vetor mestre em curvas, variantes, exportações digitais/impressas, ícones e tokens. Não criar pastas vazias antecipadamente. Usar versionamento explícito e revisão por commit; não sobrescrever versões históricas. Exportações PNG, pranchas e ZIPs reproduzíveis não são duplicados nesta etapa. O pacote original de 37 arquivos foi entregue na conversa.

## Integração futura
Site (landpage), SaaS (FrontEnd), PortalCliente e Backoffice devem consumir derivados de uma mesma versão estável. Não substituir os ativos atuais sem aprovação e validação por aplicação. Sem novos logotipos, cores ou fontes por aplicação sem decisão registrada.

## Checkpoint
Concluir lettering Manrope 700 em curvas sem fallback, revisão óptica e anterioridade. Consultar o Notion para decisões e critérios completos.
