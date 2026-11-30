package com.neritech.saas.backoffice.dto;

public record BackofficeCatalogoImportacaoItem(
        long numeroLinha,
        String codigoExterno,
        String status,
        String mensagem) {
}
