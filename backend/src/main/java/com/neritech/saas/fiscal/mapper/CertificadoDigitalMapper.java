package com.neritech.saas.fiscal.mapper;

import com.neritech.saas.fiscal.domain.CertificadoDigital;
import com.neritech.saas.fiscal.dto.CertificadoDigitalResponse;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface CertificadoDigitalMapper {
    @Mapping(target = "createdAt", source = "dataCadastro")
    @Mapping(target = "updatedAt", source = "dataAtualizacao")
    CertificadoDigitalResponse toResponse(CertificadoDigital entity);
}
