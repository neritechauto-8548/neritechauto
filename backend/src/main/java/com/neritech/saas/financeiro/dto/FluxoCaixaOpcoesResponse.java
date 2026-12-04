package com.neritech.saas.financeiro.dto;

import java.util.List;

public record FluxoCaixaOpcoesResponse(
        String empresaNome,
        String empresaDocumento,
        List<Conta> contas,
        List<Plano> planos,
        List<TipoDocumento> tiposDocumento,
        List<Funcionario> funcionarios) {

    public record Conta(Long id, String bancoNome, String contaFinal) {}
    public record Plano(Long id, String codigo, String nome) {}
    public record TipoDocumento(Long id, String descricao) {}
    public record Funcionario(Long id, String nomeCompleto) {}
}
