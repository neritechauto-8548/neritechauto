package com.neritech.saas.gestaoUsuarios.mapper;

import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.dto.UsuarioRequest;
import com.neritech.saas.gestaoUsuarios.dto.UsuarioResponse;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface UsuarioMapper {

    @Mapping(target = "grupoId", source = "grupo.id")
    @Mapping(target = "grupoNome", source = "grupo.descricao")
    @Mapping(target = "permissions", ignore = true) // Carregado pelo serviço a partir do grupo
    @Mapping(target = "cargo", source = "perfil.cargo")
    @Mapping(target = "departamento", source = "perfil.departamento")
    @Mapping(target = "telefone", source = "perfil.telefone")
    @Mapping(target = "avatarUrl", source = "perfil.avatarUrl")
    @Mapping(target = "preferencias", source = "perfil.preferencias")
    @Mapping(target = "funcionarioId", ignore = true)
    @Mapping(target = "planoNivel", ignore = true)
    @Mapping(target = "assinaturaAtiva", ignore = true)
    @Mapping(target = "subscriptionStatus", ignore = true)
    @Mapping(target = "stripeUrl", ignore = true)
    @Mapping(target = "conviteTokenExpira", ignore = true)
    UsuarioResponse toResponse(Usuario usuario);

    @Mapping(target = "senha", ignore = true)
    @Mapping(target = "perfil", ignore = true) // Tratado no serviço
    @Mapping(target = "grupo", ignore = true) // Resolvido pelo ID no serviço com escopo da empresa
    @Mapping(target = "id", ignore = true)
    @Mapping(target = "empresaId", ignore = true) // Definido pelo contexto seguro do tenant
    @Mapping(target = "dataCadastro", ignore = true)
    @Mapping(target = "dataAtualizacao", ignore = true)
    @Mapping(target = "criadoPor", ignore = true)
    @Mapping(target = "atualizadoPor", ignore = true)
    @Mapping(target = "dataBloqueio", ignore = true)
    @Mapping(target = "motivoBloqueio", ignore = true)
    @Mapping(target = "deveTrocarSenha", ignore = true)
    @Mapping(target = "ultimoAcesso", ignore = true)
    Usuario toEntity(UsuarioRequest request);
}
