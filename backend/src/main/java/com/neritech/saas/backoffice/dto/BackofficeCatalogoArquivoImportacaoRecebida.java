package com.neritech.saas.backoffice.dto;

import java.util.UUID;

public record BackofficeCatalogoArquivoImportacaoRecebida(
        UUID id,
        String arquivoNome,
        String arquivoSha256,
        long descobertos,
        boolean publicarNoCadastro,
        String status) {
}
