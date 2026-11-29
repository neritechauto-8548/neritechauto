package com.neritech.saas.veiculo.dto;

import com.neritech.saas.veiculo.domain.enums.StatusVeiculo;

public record FiltroVeiculos(
        Long clienteId, String busca, String cliente, String marca, String modelo, String placa, StatusVeiculo situacao
) {}
