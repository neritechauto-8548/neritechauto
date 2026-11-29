package com.neritech.saas.backoffice.dto;

import java.util.List;

public record BackofficeCatalogoResumo(
        long tiposVeiculo,
        long marcas,
        long modelos,
        long versoes,
        long referenciasFipe,
        long imagensAprovadas,
        long importacoesComFalha,
        List<Fonte> fontes) {
    public record Fonte(String codigo, String nome, String situacaoLicenca, boolean ativo,
                        String termosUrl, java.time.LocalDateTime avaliadaEm, String avaliador,
                        String observacaoLicenca, int versaoLicenca) {}
}
