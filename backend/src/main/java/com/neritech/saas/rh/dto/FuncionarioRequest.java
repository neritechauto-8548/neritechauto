package com.neritech.saas.rh.dto;

import com.neritech.saas.rh.domain.enums.Escolaridade;
import com.neritech.saas.rh.domain.enums.Sexo;
import com.neritech.saas.rh.domain.enums.StatusFuncionario;
import com.neritech.saas.rh.domain.enums.TipoContrato;
import com.fasterxml.jackson.annotation.JsonAnySetter;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record FuncionarioRequest(
        @NotNull @Positive Long empresaId,
        @Positive Long usuarioId,
        @Size(max = 20) String matricula,
        @NotBlank @Size(min = 2, max = 255) String nomeCompleto,
        @NotBlank @Size(max = 14) String cpf,
        @Size(max = 20) String rg,
        @PastOrPresent LocalDate dataNascimento,
        Sexo sexo,

        Escolaridade escolaridade,

        @Positive Long cargoId,
        @Positive Long departamentoId,
        LocalDate dataAdmissao,
        LocalDate dataDemissao,
        TipoContrato tipoContrato,
        @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal salarioBase,

        @PositiveOrZero @Digits(integer = 6, fraction = 2) BigDecimal valeTransporte,

        StatusFuncionario status,
        @Size(max = 2000) String motivoInativacao,

        @Pattern(regexp = "[0-9]{5}-?[0-9]{3}") String cep,
        @Size(max = 255) String logradouro,
        @Size(max = 20) String numero,
        @Size(max = 100) String complemento,
        @Size(max = 100) String bairro,
        @Size(max = 100) String cidade,
        @Pattern(regexp = "AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO") String estado,

        @Size(max = 15) String pisPasep,

        @Size(max = 20) String carteiraTrabalho,

        @Size(max = 500) String fotoFuncionarioUrl,
        @Size(max = 2000) String observacoes,
        @PositiveOrZero Integer versao,
        @Size(max = 50) String perfilProfissional,
        @Size(max = 80) String registroProfissional,
        @Size(max = 80) String tipoProfissional,
        @Size(max = 100) String areaAtuacao,
        @PositiveOrZero @DecimalMax("100.00") @Digits(integer = 3, fraction = 2) BigDecimal comissaoPecas,
        @PositiveOrZero @DecimalMax("100.00") @Digits(integer = 3, fraction = 2) BigDecimal comissaoServicos,
        @Size(max = 255) String linhasTransporte) {

    public FuncionarioRequest {
        nomeCompleto = texto(nomeCompleto);
        matricula = texto(matricula);
        cpf = texto(cpf);
        cep = texto(cep);
        estado = texto(estado);
        if (estado != null) estado = estado.toUpperCase(java.util.Locale.ROOT);
    }

    private static String texto(String valor) {
        return valor == null || valor.isBlank() ? null : valor.strip();
    }

    @JsonAnySetter
    public void rejeitarCampoDesconhecido(String campo, Object valor) {
        throw new IllegalArgumentException("O cadastro contém campo desconhecido.");
    }
}
