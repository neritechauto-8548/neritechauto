package com.neritech.saas.empresa.dto;

import com.neritech.saas.empresa.domain.enums.TipoEndereco;
import jakarta.validation.constraints.*;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = false)
public record EnderecoEmpresaRequest(
        @NotNull(message = "O ID da empresa Ã© obrigatÃ³rio") Long empresaId,

        TipoEndereco tipoEndereco,

        @NotBlank(message = "O CEP é obrigatório") @Pattern(regexp = "\\d{5}-?\\d{3}", message = "CEP deve conter oito dígitos") String cep,

        @NotBlank(message = "O logradouro Ã© obrigatÃ³rio") @Size(max = 255) String logradouro,

        @NotBlank(message = "O nÃºmero Ã© obrigatÃ³rio") @Size(max = 20) String numero,

        @Size(max = 100) String complemento,

        @NotBlank(message = "O bairro Ã© obrigatÃ³rio") @Size(max = 100) String bairro,

        @NotBlank(message = "A cidade Ã© obrigatÃ³ria") @Size(max = 100) String cidade,

        @NotBlank(message = "O estado é obrigatório")
        @Pattern(regexp = "AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO",
                flags = Pattern.Flag.CASE_INSENSITIVE, message = "Informe uma sigla de UF brasileira válida") String estado,

        @Size(max = 50) String pais,

        Boolean principal,
        Boolean ativo,
        @Min(0) Integer versao) {

    public EnderecoEmpresaRequest {
        cep = normalizarCep(cep);
        logradouro = aparar(logradouro);
        numero = aparar(numero);
        complemento = aparar(complemento);
        bairro = aparar(bairro);
        cidade = aparar(cidade);
        estado = estado == null ? null : estado.trim().toUpperCase(java.util.Locale.ROOT);
        pais = aparar(pais);
    }

    private static String normalizarCep(String valor) {
        if (valor == null) return null;
        String aparado = valor.trim();
        return aparado.matches("\\d{5}-?\\d{3}") ? aparado.replace("-", "") : aparado;
    }

    private static String aparar(String valor) {
        return valor == null ? null : valor.trim();
    }
}
