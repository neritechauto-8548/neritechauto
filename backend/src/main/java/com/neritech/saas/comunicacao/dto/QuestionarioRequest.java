package com.neritech.saas.comunicacao.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record QuestionarioRequest(
        @NotNull Long empresaId,
        @NotBlank @Size(max = 255) String dsQuestionario,
        @Size(max = 500) String urlImagem,
        @Size(max = 2000) String mensagemInicial,
        @Size(max = 2000) String mensagemFinal,
        Boolean snAtivo
) {
    public QuestionarioRequest(Long empresaId, String dsQuestionario, String urlImagem, Boolean snAtivo) {
        this(empresaId, dsQuestionario, urlImagem, null, null, snAtivo);
    }
}

