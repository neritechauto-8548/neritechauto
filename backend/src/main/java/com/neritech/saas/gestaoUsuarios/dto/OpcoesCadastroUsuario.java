package com.neritech.saas.gestaoUsuarios.dto;

import java.util.List;

public record OpcoesCadastroUsuario(List<Grupo> grupos, List<Funcionario> funcionarios) {
    public record Grupo(Long id, String nome) {}
    public record Funcionario(Long id, String nomeCompleto, String cargoNome) {}
}
