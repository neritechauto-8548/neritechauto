package com.neritech.saas.backoffice.dto;

import java.util.List;

public record BackofficePerfilAcesso(String codigo, String nome, List<Permissao> permissoes) {
    public record Permissao(String codigo, String descricao) {}
}
