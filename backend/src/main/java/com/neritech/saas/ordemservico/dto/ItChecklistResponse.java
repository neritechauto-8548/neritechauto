package com.neritech.saas.ordemservico.dto;

import java.time.LocalDateTime;

public record ItChecklistResponse(
        Long id,
        Long checkListId,
        String dsItChecklist,
        String prioridade,
        Long produtoId,
        Long servicoId,
        LocalDateTime dataCadastro,
        LocalDateTime dataAtualizacao
) {}

