package com.neritech.saas.trial.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class TrialRegisterRequest {

    @NotBlank(message = "O nome completo é obrigatório")
    private String nomeCompleto;

    @NotBlank(message = "O email é obrigatório")
    @Email(message = "Email inválido")
    private String email;

    @NotBlank(message = "O telefone é obrigatório")
    private String telefone;

    private String celular;

    @NotBlank(message = "Informe o nome da oficina")
    @Size(max = 255)
    private String nomeEmpresa;

    @NotBlank(message = "Informe o CPF ou o CNPJ")
    private String cnpjOuCpf;

    private String tipoPessoa;

    private String cpfResponsavel;

    private String cnpjOficina;

    private String cep;

    @Size(min = 12, max = 128, message = "A senha deve ter entre 12 e 128 caracteres")
    private String senha;

    private Long planoId;

    @NotBlank(message = "A versão dos termos é obrigatória")
    private String versaoLegal;

    @jakarta.validation.constraints.AssertTrue(message = "O aceite dos termos é obrigatório")
    private boolean aceiteLegal;

    private String segmento;
}
