package com.neritech.saas.cliente.dto;

import jakarta.validation.constraints.Size;

public record AlteracaoCategoriaCliente(@Size(max = 60) String categoria) {
}
