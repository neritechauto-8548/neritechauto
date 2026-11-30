package com.neritech.saas.common.concurrency;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

/** Serializes a scheduled job across DEV Local and DEV Cloud using the shared PostgreSQL session. */
@Component
@RequiredArgsConstructor
@Slf4j
public class PostgresJobLock {
    private final JdbcTemplate jdbc;

    public boolean executarSeDisponivel(String chave, Runnable trabalho) {
        return jdbc.execute((ConnectionCallback<Boolean>) connection -> {
            if (!connection.getAutoCommit()) {
                throw new IllegalStateException("O lock de job precisa de uma conexão PostgreSQL fora de transação.");
            }
            boolean adquirido;
            try (PreparedStatement statement = connection.prepareStatement(
                    "select pg_try_advisory_lock(hashtextextended(?, 0))")) {
                statement.setString(1, chave);
                try (ResultSet resultado = statement.executeQuery()) {
                    resultado.next();
                    adquirido = resultado.getBoolean(1);
                }
            }
            if (!adquirido) {
                log.debug("Job compartilhado ignorado porque outra instância mantém o lock: {}", chave);
                return false;
            }
            try {
                trabalho.run();
                return true;
            } finally {
                try (PreparedStatement statement = connection.prepareStatement(
                        "select pg_advisory_unlock(hashtextextended(?, 0))")) {
                    statement.setString(1, chave);
                    try (ResultSet resultado = statement.executeQuery()) {
                        if (!resultado.next() || !resultado.getBoolean(1)) {
                            log.error("O PostgreSQL não confirmou a liberação do lock do job {}.", chave);
                        }
                    }
                } catch (SQLException falha) {
                    log.error("Não foi possível liberar o lock do job PostgreSQL {}.", chave, falha);
                    throw falha;
                }
            }
        });
    }
}
