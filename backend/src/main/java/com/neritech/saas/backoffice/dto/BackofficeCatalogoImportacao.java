package com.neritech.saas.backoffice.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record BackofficeCatalogoImportacao(
        UUID id,
        String fornecedor,
        String tipoVeiculo,
        LocalDate competencia,
        String status,
        String etapa,
        long descobertos,
        long processados,
        long inseridos,
        long atualizados,
        long ignorados,
        long comErro,
        Instant iniciadaEm,
        Instant concluidaEm,
        long duracaoSegundos,
        String checkpoint,
        String ultimoErro,
        String criadaPor,
        String arquivoNome,
        String arquivoSha256,
        Long arquivoTamanhoBytes,
        boolean publicarNoCadastro) {
}
