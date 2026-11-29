package com.neritech.saas.rh.mapper;

import com.neritech.saas.rh.domain.Funcionario;
import com.neritech.saas.rh.dto.FuncionarioRequest;
import com.neritech.saas.rh.dto.FuncionarioResponse;
import org.mapstruct.*;

@Mapper(componentModel = "spring")
public interface FuncionarioMapper {

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "fotoFuncionarioUrl", ignore = true)
    @Mapping(target = "versao", ignore = true)
    @Mapping(target = "dataCadastro", ignore = true)
    @Mapping(target = "dataAtualizacao", ignore = true)
    @Mapping(target = "criadoPor", ignore = true)
    @Mapping(target = "atualizadoPor", ignore = true)
    Funcionario toEntity(FuncionarioRequest request);

    @Mapping(source = "cargo.nome", target = "cargoNome")
    @Mapping(source = "departamento.descricao", target = "departamentoNome")
    @Mapping(target = "fotoFuncionarioUrl", expression = "java(urlPublicaFoto(entity))")
    FuncionarioResponse toResponse(Funcionario entity);

    default String urlPublicaFoto(Funcionario entity) {
        return entity.getFotoFuncionarioUrl() == null || entity.getFotoFuncionarioUrl().isBlank()
                ? null : "/api/v1/rh/funcionarios/" + entity.getId() + "/foto";
    }

    @Mapping(target = "usuarioId", nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "matricula", nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "status", nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "id", ignore = true)
    @Mapping(target = "empresaId", ignore = true)
    @Mapping(target = "fotoFuncionarioUrl", ignore = true)
    @Mapping(target = "versao", ignore = true)
    @Mapping(target = "dataCadastro", ignore = true)
    @Mapping(target = "dataAtualizacao", ignore = true)
    @Mapping(target = "criadoPor", ignore = true)
    @Mapping(target = "atualizadoPor", ignore = true)
    void updateEntity(FuncionarioRequest request, @MappingTarget Funcionario entity);
}
