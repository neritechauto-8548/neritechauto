package com.neritech.saas.comunicacao.dto;

public record OportunidadeCrmLinhaResponse(
        long clienteId,
        String nome,
        String email,
        String veiculo,
        String detalhe) {}
