package com.neritech.saas.financeiro.mapper;

import com.neritech.saas.financeiro.domain.FluxoCaixa;
import com.neritech.saas.financeiro.dto.FluxoCaixaRequest;
import com.neritech.saas.financeiro.dto.FluxoCaixaResponse;
import org.mapstruct.*;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface FluxoCaixaMapper {
    @Mapping(target = "contaBancaria", ignore = true)
    @Mapping(target = "centroCusto", ignore = true)
    @Mapping(target = "formaPagamento", ignore = true)
    @Mapping(target = "contaDestino", ignore = true)
    @Mapping(target = "planoContas", ignore = true)
    @Mapping(target = "tipoDocumento", ignore = true)
    @Mapping(target = "estornoDe", ignore = true)
    @Mapping(target = "dataConciliacao", ignore = true)
    @Mapping(target = "dataMovimentacao", source = "dataMovimento")
    FluxoCaixa toEntity(FluxoCaixaRequest request);

    @Mapping(target = "contaBancariaNome", source = "contaBancaria.bancoNome")
    @Mapping(target = "contaBancariaId", source = "contaBancaria.id")
    @Mapping(target = "centroCustoNome", source = "centroCusto.descricao")
    @Mapping(target = "centroCustoId", source = "centroCusto.id")
    @Mapping(target = "formaPagamentoNome", source = "formaPagamento.nome")
    @Mapping(target = "planoContasId", source = "planoContas.id")
    @Mapping(target = "planoContasNome", source = "planoContas.nome")
    @Mapping(target = "tipoDocumentoId", source = "tipoDocumento.id")
    @Mapping(target = "tipoDocumentoNome", source = "tipoDocumento.descricao")
    @Mapping(target = "contaDestinoId", source = "contaDestino.id")
    @Mapping(target = "contaDestinoNome", source = "contaDestino.bancoNome")
    @Mapping(target = "estornoDeId", source = "estornoDe.id")
    @Mapping(target = "conciliado", source = "conciliado")
    @Mapping(target = "pagamentoId", expression = "java(getPagamentoId(entity))")
    @Mapping(target = "recebimentoId", expression = "java(getRecebimentoId(entity))")
    @Mapping(target = "dataMovimento", source = "dataMovimentacao")
    @Mapping(target = "dataVencimento", ignore = true)
    @Mapping(target = "dataPagamento", ignore = true)
    FluxoCaixaResponse toResponse(FluxoCaixa entity);

    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "contaBancaria", ignore = true)
    @Mapping(target = "centroCusto", ignore = true)
    @Mapping(target = "formaPagamento", ignore = true)
    @Mapping(target = "contaDestino", ignore = true)
    @Mapping(target = "planoContas", ignore = true)
    @Mapping(target = "tipoDocumento", ignore = true)
    @Mapping(target = "estornoDe", ignore = true)
    @Mapping(target = "dataConciliacao", ignore = true)
    @Mapping(target = "dataMovimentacao", source = "dataMovimento")
    void updateEntityFromDTO(FluxoCaixaRequest request, @MappingTarget FluxoCaixa entity);

    default Long getPagamentoId(FluxoCaixa entity) {
        if (entity == null) return null;
        return entity.getTipoMovimentacao() == com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.SAIDA
                ? entity.getDocumentoId() : null;
    }

    default Long getRecebimentoId(FluxoCaixa entity) {
        if (entity == null) return null;
        return entity.getTipoMovimentacao() == com.neritech.saas.financeiro.domain.enums.TipoMovimentacao.ENTRADA
                ? entity.getDocumentoId() : null;
    }
}
