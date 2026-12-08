# CT-DOC-007 — Comprovantes financeiros fora do escopo

**Status:** NÃO APLICÁVEL

REC-PORT-07 delimita o hub do Portal a artefatos autorizados: PDF da revisão de orçamento publicada, comprovante de decisão de aprovação e recibos reais de entrada/entrega. A tela não consulta contas a receber, registra quitações nem gera comprovantes financeiros. Adicionar esse fluxo nesta homologação ampliaria o escopo do hub para o módulo Financeiro.

O contrato do Portal confirma a delimitação: a allowlist de `PortalDocumentoService` contém apenas `ORCAMENTO_PUBLICADO`, `COMPROVANTE_APROVACAO`, `COMPROVANTE_ENTRADA` e `COMPROVANTE_ENTREGA`; as rotas de documentos não encaminham downloads financeiros. Os tipos não autorizados são rejeitados pelo filtro.

Por isso, não há conta ou comprovante financeiro a testar nesta tela. Este controle não reduz o critério de qualidade dos documentos efetivamente oferecidos pelo Portal.
