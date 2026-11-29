package com.neritech.saas.veiculo.mapper;

import com.neritech.saas.veiculo.domain.Veiculo;
import com.neritech.saas.veiculo.dto.VeiculoRequest;
import com.neritech.saas.veiculo.dto.VeiculoResponse;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "spring")
public interface VeiculoMapper {

    @Mapping(target = "cliente", ignore = true)
    @Mapping(target = "marca", ignore = true)
    @Mapping(target = "modelo", ignore = true)
    @Mapping(target = "anoModelo", ignore = true)
    @Mapping(target = "tipoCombustivel", ignore = true)
    @Mapping(target = "id", ignore = true)
    @Mapping(target = "dataCadastro", ignore = true)
    @Mapping(target = "dataAtualizacao", ignore = true)
    @Mapping(target = "criadoPor", ignore = true)
    @Mapping(target = "atualizadoPor", ignore = true)
    @Mapping(target = "versao", ignore = true)
    @Mapping(target = "empresaId", ignore = true)
    Veiculo toEntity(VeiculoRequest request);

    @Mapping(target = "clienteId", source = "cliente.id")
    @Mapping(target = "clienteNome", expression = "java(nomeCliente(entity))")
    @Mapping(target = "marcaId", source = "marca.id")
    @Mapping(target = "marcaNome", expression = "java(entity.getMarca() == null ? entity.getMarcaInformada() : entity.getMarca().getNome())")
    @Mapping(target = "modeloId", source = "modelo.id")
    @Mapping(target = "modeloNome", expression = "java(entity.getModelo() == null ? entity.getModeloInformado() : entity.getModelo().getNome())")
    @Mapping(target = "modeloImagemUrl", source = "modelo.imagemUrl")
    @Mapping(target = "anoModeloId", source = "anoModelo.id")
    @Mapping(target = "anoFabricacao", expression = "java(entity.getAnoModelo() == null ? entity.getAnoFabricacaoInformado() : entity.getAnoModelo().getAnoFabricacao())")
    @Mapping(target = "anoModelo", expression = "java(entity.getAnoModelo() == null ? entity.getAnoModeloInformado() : entity.getAnoModelo().getAnoModelo())")
    @Mapping(target = "versaoModelo", source = "versaoInformada")
    @Mapping(target = "combustivelId", source = "tipoCombustivel.id")
    @Mapping(target = "combustivelNome", source = "tipoCombustivel.nome")
    VeiculoResponse toResponse(Veiculo entity);

    default String nomeCliente(Veiculo entity) {
        var cliente = entity.getCliente();
        if (cliente == null) return null;
        if (cliente.getNomeCompleto() != null && !cliente.getNomeCompleto().isBlank()) return cliente.getNomeCompleto();
        if (cliente.getNomeFantasia() != null && !cliente.getNomeFantasia().isBlank()) return cliente.getNomeFantasia();
        return cliente.getRazaoSocial();
    }

    @Mapping(target = "cliente", ignore = true)
    @Mapping(target = "marca", ignore = true)
    @Mapping(target = "modelo", ignore = true)
    @Mapping(target = "anoModelo", ignore = true)
    @Mapping(target = "tipoCombustivel", ignore = true)
    @Mapping(target = "id", ignore = true)
    @Mapping(target = "dataCadastro", ignore = true)
    @Mapping(target = "dataAtualizacao", ignore = true)
    @Mapping(target = "criadoPor", ignore = true)
    @Mapping(target = "atualizadoPor", ignore = true)
    @Mapping(target = "versao", ignore = true)
    @Mapping(target = "empresaId", ignore = true)
    void updateEntityFromRequest(VeiculoRequest request, @MappingTarget Veiculo entity);
}
