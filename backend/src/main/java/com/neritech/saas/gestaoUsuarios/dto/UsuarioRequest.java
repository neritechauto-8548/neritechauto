package com.neritech.saas.gestaoUsuarios.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;


@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UsuarioRequest {

    @NotBlank(message = "Nome é obrigatório")
    @jakarta.validation.constraints.Size(max = 255)
    private String nomeCompleto;

    @jakarta.validation.constraints.Pattern(regexp = "[a-zA-Z0-9._-]{3,80}", message = "Login deve ter 3 a 80 caracteres e usar letras, números, ponto, hífen ou sublinhado")
    private String login;

    @NotBlank(message = "Email é obrigatório")
    @Email(message = "Email inválido")
    @jakarta.validation.constraints.Size(max = 255)
    private String email;

    @jakarta.validation.constraints.Size(max = 128)
    @lombok.ToString.Exclude
    private String senha; // Opcional na atualização e no convite

    private boolean ativo;
    private boolean bloqueado;

    /** Grupo único de permissões atribuído ao usuário. */
    private Long grupoId;
    
    // Perfil data
    private String cargo;
    private String departamento;
    private String telefone;
    private java.util.Map<String, Object> preferencias;
    private Integer versao;

    private Long funcionarioId;

    @com.fasterxml.jackson.annotation.JsonIgnore
    private boolean vinculoInformado;

    public void setFuncionarioId(Long funcionarioId) {
        this.funcionarioId = funcionarioId;
        this.vinculoInformado = true;
    }

    public void setEmail(String email) {
        this.email = email == null ? null : email.trim();
    }

    public void setLogin(String login) {
        this.login = login == null ? null : login.trim();
    }
}
