package com.neritech.saas.gestaoUsuarios.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginRequest {

    @NotBlank(message = "Login ou e-mail é obrigatório")
    @jakarta.validation.constraints.Pattern(regexp = "(?i)([a-z0-9._-]{3,80}|[^\\s@]+@[^\\s@]+\\.[^\\s@]+)", message = "Informe um login válido ou um e-mail válido")
    private String email;

    @NotBlank(message = "Senha é obrigatória")
    private String senha;

    private String ipAddress;
    private String userAgent;
}
