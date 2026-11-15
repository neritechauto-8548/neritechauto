package com.neritech.saas.informativos.dto;

import java.util.List;

public record InformativoOpcoesResponse(List<UsuarioOpcao> usuarios, List<GrupoOpcao> grupos) {
    public record UsuarioOpcao(Long id, String nome, Long grupoId, String grupoNome) {}
    public record GrupoOpcao(Long id, String nome) {}
}
