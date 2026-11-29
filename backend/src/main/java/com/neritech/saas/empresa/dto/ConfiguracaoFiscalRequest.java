package com.neritech.saas.empresa.dto;

import com.neritech.saas.empresa.domain.enums.RegimeTributario;
import com.neritech.saas.empresa.domain.*;
import com.neritech.saas.empresa.domain.enums.AmbienteNFe;
import com.neritech.saas.empresa.domain.enums.AnexoSimples;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = false)
public record ConfiguracaoFiscalRequest(
        @NotNull Long empresaId,
        RegimeTributario regimeTributario,
        AnexoSimples anexoSimples,
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal aliquotaIss,
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal aliquotaIcms,
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal aliquotaPis,
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal aliquotaCofins,
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal aliquotaCsll,
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal aliquotaIrpj,
        @Pattern(regexp = "^\\s*$|\\s*\\d{7}\\s*") @Size(max = 7) String codigoMunicipioPrestacao,
        @Pattern(regexp = "^\\s*$|\\s*\\d{4}\\s*") @Size(max = 4) String cfopVendaDentroEstado,
        @Pattern(regexp = "^\\s*$|\\s*\\d{4}\\s*") @Size(max = 4) String cfopVendaForaEstado,
        @Pattern(regexp = "^\\s*$|\\s*\\d{4}\\s*") @Size(max = 4) String cfopServico,
        Integer serieNfe,
        Long numeracaoNfe,
        AmbienteNFe ambienteNfe,
        String certificadoDigitalA1,
        String senhaCertificado,
        LocalDate validadeCertificado,
        
        // --- NFe ---
        String situacaoTributariaIcmsNfe,
        String situacaoTributariaPisNfe,
        String situacaoTributariaCofinsNfe,
        String mensagemDadosAdicionaisNfe,
        Boolean mostrarCnpjNfe,
        Boolean utilizarCodigoProdutoOriginalNfe,

        // --- NFCe ---
        String situacaoTributariaIcmsNfce,
        String situacaoTributariaPisNfce,
        String situacaoTributariaCofinsNfce,
        String mensagemDadosAdicionaisNfce,
        Integer serieNfce,
        @Pattern(regexp = "^\\s*$|\\s*\\d{4}\\s*") @Size(max = 4) String cfopPadraoNfce,

        // --- NFSe Homologacao ---
        Long sequencialRpseHomologacao,
        String serieRpseHomologacao,
        Long sequencialLoteRpseHomologacao,
        String usuarioAcessoProvedorHomologacao,
        String tokenAcessoProvedorHomologacao,

        // --- NFSe Producao ---
        Long sequencialRpseProducao,
        String serieRpseProducao,
        Long sequencialLoteRpseProducao,
        String usuarioAcessoProvedorProducao,
        String tokenAcessoProvedorProducao,

        // --- NFSe Gerais ---
        String cnaeServico,
        String codigoServicoMunicipal,
        String itemListaServico,
        String codigoNbs,
        String codigoTributacaoMunicipio,
        String unidadeServico,
        String descricaoServicoMunicipal,
        String naturezaOperacaoNfse,
        String regimeEspecialTributacaoNfse,
        Boolean issRetidoFonte,
        String outrasInformacoesNfse,
        String logoNfsePath,

        // --- Reforma Tributaria ---
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal aliquotaIbs,
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal percentualDiferimentoIbs,
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal percentualReducaoIbs,
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal aliquotaCbs,
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal percentualDiferimentoCbs,
        @Digits(integer = 4, fraction = 4) @DecimalMin("0.0000") @DecimalMax("100.0000") BigDecimal percentualReducaoCbs,
        String situacaoTributariaIbsCbs,
        String classificacaoTributariaIbsCbs,
        @Min(0) Integer versao) {
}
