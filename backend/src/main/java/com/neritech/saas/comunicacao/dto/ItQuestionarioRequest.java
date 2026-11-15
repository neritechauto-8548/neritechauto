package com.neritech.saas.comunicacao.dto;

import com.neritech.saas.comunicacao.domain.enums.TipoItemQuestionario;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

public record ItQuestionarioRequest(
        @NotNull Long questionarioId,
        @NotBlank @Size(max = 255) String dsItQuestionario,
        @NotNull TipoItemQuestionario tpItQuestionario,
        List<@NotBlank @Size(max = 120) String> opcoes
) {
    public ItQuestionarioRequest(Long questionarioId, String dsItQuestionario, TipoItemQuestionario tpItQuestionario) {
        this(questionarioId, dsItQuestionario, tpItQuestionario, List.of());
    }
}

