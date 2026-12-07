package com.neritech.saas.portalCliente.auth;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class PortalEscopoService {
    private final JdbcTemplate jdbc;

    public PortalEscopoService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public PortalEscopo exigirVinculoAtivo(PortalPrincipal principal, String identificador) {
        long vinculoId = interpretarIdentificador(identificador);
        List<PortalEscopo> escopos = jdbc.query("""
                SELECT v.id, v.conta_id, v.empresa_id, v.cliente_id,
                       v.estado AS estado_vinculo, e.ativo AS empresa_ativa,
                       COALESCE(NULLIF(BTRIM(e.nome_fantasia), ''),
                                NULLIF(BTRIM(e.razao_social), ''), 'Oficina autorizada') AS nome_oficina
                FROM public.vinculos_portal v
                JOIN public.empresa e ON e.id = v.empresa_id
                JOIN public.cliente c ON c.id = v.cliente_id AND c.empresa_id = v.empresa_id
                WHERE v.id = ? AND v.conta_id = ?
                """, (rs, row) -> {
            if (!"ATIVO".equals(rs.getString("estado_vinculo")) || !rs.getBoolean("empresa_ativa")) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Este vínculo não está disponível para consultar dados.");
            }
            return new PortalEscopo(rs.getLong("id"), rs.getLong("conta_id"), rs.getLong("empresa_id"),
                    rs.getLong("cliente_id"), rs.getString("nome_oficina"));
        }, vinculoId, principal.contaId());

        return escopos.stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Vínculo não encontrado."));
    }

    private long interpretarIdentificador(String identificador) {
        if (identificador == null || !identificador.matches("[1-9][0-9]{0,18}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um vínculo válido.");
        }
        try {
            return Long.parseLong(identificador);
        } catch (NumberFormatException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um vínculo válido.");
        }
    }
}
