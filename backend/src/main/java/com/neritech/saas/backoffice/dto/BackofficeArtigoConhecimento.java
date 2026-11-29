package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;

public record BackofficeArtigoConhecimento(long id, String titulo, String categoria, String conteudo,
        boolean ativo, int versao, LocalDateTime criadoEm, LocalDateTime atualizadoEm) {}
