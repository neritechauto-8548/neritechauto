# NERITECH AUTO — Identidade visual

Fonte versionada de ativos de marca, separada das quatro aplicações. O [Design System oficial no Notion](https://app.notion.com/42501fd65a9c81ae85f6f094ace17764) permanece a fonte oficial de decisões e documentação.

## Candidato atual: v0.2.0-rc1
- [Vetor mestre em curvas](v0.2.0-rc1/masters/neritech-auto-essential-03c-master.svg): 03C — Transição / B — Essential.
- Manrope Bold 700 real, versão 4.505, sem fallback. 34 SVGs conferidos por igualdade dos hashes Git com o pacote local; 128 renderizações comparativas executadas localmente.
- [Manifesto](v0.2.0-rc1/manifest.json), [QA](v0.2.0-rc1/qa/validacao.json), [orientação de exportações](v0.2.0-rc1/exports/README.md), [manual — índice técnico](v0.2.0-rc1/manual/README.md).
- **NO-GO para produção:** revisão visual do lettering final e das variações, anterioridade jurídica, testes reais nas aplicações e prova gráfica pendentes. O kit de 300 arquivos, incluindo PDF do manual e derivados binários, foi entregue na conversa; os fontes editáveis ficam no Git para evitar duplicação de exportações.
- Versão anterior [v0.1.0-candidate](v0.1.0-candidate/) preservada integralmente. Nenhuma aplicação consome este candidato automaticamente.

## Organização vigente
```
design/brand/
  README.md
  v0.1.0-candidate/  # histórico
  v0.2.0-rc1/
    masters/ logos/ symbols/ icons/
    social/ stationery/ typography/ tokens/
    exports/ manual/ qa/
    README.md
    manifest.json
```

## Integração futura
Site (landpage), SaaS (FrontEnd), PortalCliente e Backoffice deverão consumir derivados de uma mesma versão estável. Não alterar ativos atuais nem promover o candidato sem aprovação, verificação jurídica e validação por aplicação. Não sobrescrever versões históricas.

## Checkpoint
QA-BRAND-03C-02: vetor mestre em curvas concluído; revisar aplicação visual e jurídica antes da liberação. Consultar o Notion para decisões e critérios completos.
