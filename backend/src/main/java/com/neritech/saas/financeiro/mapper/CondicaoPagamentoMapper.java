package com.neritech.saas.financeiro.mapper;

import com.neritech.saas.financeiro.domain.CondicaoPagamento;
import com.neritech.saas.financeiro.dto.CondicaoPagamentoRequest;
import com.neritech.saas.financeiro.dto.CondicaoPagamentoResponse;
import org.mapstruct.*;

@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface CondicaoPagamentoMapper {
    @Mapping(target = "parcelas", ignore = true)
    CondicaoPagamento toEntity(CondicaoPagamentoRequest request);

    @Mapping(target = "parcelas", source = "parcelas")
    CondicaoPagamentoResponse toResponse(CondicaoPagamento entity);

    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "parcelas", ignore = true)
    void updateEntityFromDTO(CondicaoPagamentoRequest request, @MappingTarget CondicaoPagamento entity);
}
