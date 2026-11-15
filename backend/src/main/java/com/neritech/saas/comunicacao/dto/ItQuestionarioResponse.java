package com.neritech.saas.comunicacao.dto;

import com.neritech.saas.comunicacao.domain.enums.TipoItemQuestionario;
import java.time.LocalDateTime;
import java.util.List;

public record ItQuestionarioResponse(
        Long id,
        Long questionarioId,
        String dsItQuestionario,
        TipoItemQuestionario tpItQuestionario,
        List<String> opcoes,
        LocalDateTime dataCadastro,
        LocalDateTime dataAtualizacao
) {}

