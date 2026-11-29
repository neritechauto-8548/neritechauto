package com.neritech.saas.backoffice.dto;

public record BackofficeCatalogoLinha(
        long id,
        String nome,
        String codigoFonte,
        String situacao,
        String revisao,
        String agrupador,
        long relacionados) {}
