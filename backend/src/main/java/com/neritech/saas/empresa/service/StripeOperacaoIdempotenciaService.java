package com.neritech.saas.empresa.service;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

/** Persiste chaves de mutações Stripe antes da chamada externa para suportar retry após falhas de rede. */
@Service
@RequiredArgsConstructor
public class StripeOperacaoIdempotenciaService {
    private final JdbcTemplate jdbc;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public String reservar(Long assinaturaId, Operacao operacao) {
        String coluna = operacao == Operacao.CANCELAR
                ? "chave_idempotencia_cancelamento" : "chave_idempotencia_reativacao";
        String colunaOposta = operacao == Operacao.CANCELAR
                ? "chave_idempotencia_reativacao" : "chave_idempotencia_cancelamento";
        String chave = jdbc.query("SELECT " + coluna + " FROM assinaturas_empresas WHERE id = ? FOR UPDATE",
                rs -> rs.next() ? rs.getString(1) : null, assinaturaId);
        if (chave != null && !chave.isBlank()) return chave;

        chave = UUID.randomUUID().toString();
        int atualizadas = jdbc.update("UPDATE assinaturas_empresas SET " + coluna + " = ?, " + colunaOposta
                + " = NULL WHERE id = ?", chave, assinaturaId);
        if (atualizadas != 1) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Assinatura não encontrada.");
        return chave;
    }

    public enum Operacao { CANCELAR, REATIVAR }
}
