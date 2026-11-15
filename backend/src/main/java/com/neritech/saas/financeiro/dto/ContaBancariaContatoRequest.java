package com.neritech.saas.financeiro.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ContaBancariaContatoRequest(
        @NotBlank @Size(max = 160) String nome,
        @Email @Size(max = 160) String email,
        @Size(max = 30) String telefone) {
}
