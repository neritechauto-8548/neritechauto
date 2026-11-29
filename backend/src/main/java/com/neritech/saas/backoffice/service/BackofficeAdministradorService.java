package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeAdministradorResumo;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BackofficeAdministradorService {
    private final JdbcTemplate banco;

    @Transactional(readOnly = true)
    public BackofficePageResponse<BackofficeAdministradorResumo> listar(int pagina, int tamanho,
            String busca, String situacao) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100.");
        }
        String termo = busca == null ? "" : busca.trim();
        if (termo.length() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca deve ter no máximo 100 caracteres.");
        String filtroSituacao = situacao == null || situacao.isBlank() ? null : situacao.trim().toUpperCase(java.util.Locale.ROOT);
        if (filtroSituacao != null && !List.of("ATIVO", "INATIVO", "BLOQUEADO").contains(filtroSituacao)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Situação de administrador inválida.");
        }
        String padrao = termo.isBlank() ? null : "%" + termo.toLowerCase(java.util.Locale.ROOT) + "%";
        StringBuilder where = new StringBuilder(" where 1 = 1");
        List<Object> argumentos = new ArrayList<>();
        if (padrao != null) {
            where.append(" and lower(concat_ws(' ', a.nome, a.email, a.id, perfis.lista)) like ?");
            argumentos.add(padrao);
        }
        if (filtroSituacao != null) {
            where.append(" and case when not a.ativo then 'INATIVO' when a.bloqueado_ate > current_timestamp then 'BLOQUEADO' else 'ATIVO' end = ?");
            argumentos.add(filtroSituacao);
        }
        String joins = """
                from administradores_plataforma a
                left join lateral (
                    select string_agg(p.nome, ' · ' order by p.nome) as lista
                    from administradores_perfis_backoffice ap
                    join perfis_backoffice p on p.id = ap.perfil_id
                    where ap.administrador_id = a.id
                ) perfis on true
                left join lateral (
                    select count(*) as total
                    from sessoes_backoffice s
                    where s.administrador_id = a.id and s.revogada_em is null and s.expira_em > current_timestamp
                ) sessoes on true
                """;
        Long total = banco.queryForObject("select count(*)" + joins + where, Long.class, argumentos.toArray());
        List<Object> argumentosPagina = new ArrayList<>(argumentos);
        argumentosPagina.add(tamanho);
        argumentosPagina.add((long) pagina * tamanho);
        List<BackofficeAdministradorResumo> itens = banco.query("""
                select a.id, a.nome, a.email, perfis.lista as perfis, a.ativo,
                       (a.ativo and a.bloqueado_ate > current_timestamp) as bloqueado_temporariamente, a.falhas_login,
                       a.bloqueado_ate, a.ultimo_acesso, sessoes.total as sessoes_ativas
                """ + joins + where + " order by a.id desc limit ? offset ?",
                (rs, row) -> new BackofficeAdministradorResumo(rs.getLong("id"), rs.getString("nome"),
                        rs.getString("email"), rs.getString("perfis"), rs.getBoolean("ativo"),
                        rs.getBoolean("bloqueado_temporariamente"), rs.getInt("falhas_login"),
                        dataHora(rs.getTimestamp("bloqueado_ate")), dataHora(rs.getTimestamp("ultimo_acesso")),
                        rs.getLong("sessoes_ativas")), argumentosPagina.toArray());
        long quantidade = total == null ? 0 : total;
        return new BackofficePageResponse<>(itens, pagina, tamanho, quantidade,
                (int) Math.ceil(quantidade / (double) tamanho));
    }

    private LocalDateTime dataHora(Timestamp value) { return value == null ? null : value.toLocalDateTime(); }
}
