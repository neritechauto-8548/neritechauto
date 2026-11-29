package com.neritech.saas.backoffice.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class BackofficeComunicacao {
    private BackofficeComunicacao() {}

    public record Comunicado(long id, String titulo, String conteudo, String audiencia,
                             Long planoId, String plano, Long empresaId, String empresa,
                             String status, int versao, LocalDateTime criadoEm, LocalDateTime atualizadoEm) {}
    public record ModeloEmail(long id, String codigo, String nome, String assunto, String corpoTexto,
                              boolean ativo, int versao, LocalDateTime criadoEm, LocalDateTime atualizadoEm) {}
    public record Opcoes(List<Opcao> planos, List<Opcao> empresas) {}
    public record Opcao(long id, String nome) {}
}
