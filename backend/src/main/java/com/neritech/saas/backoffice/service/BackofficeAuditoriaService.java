package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeAuditoriaItem;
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
public class BackofficeAuditoriaService {
    private final JdbcTemplate banco;

    @Transactional(readOnly = true)
    public BackofficePageResponse<BackofficeAuditoriaItem> listar(int pagina, int tamanho, String busca,
                                                                   String recurso, String resultado) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100.");
        }
        String filtroRecurso = recurso == null || recurso.isBlank() ? null : recurso.trim().toUpperCase(java.util.Locale.ROOT);
        if (filtroRecurso != null && filtroRecurso.length() > 50) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tipo de recurso inválido.");
        }
        String filtroResultado = resultado == null || resultado.isBlank() ? null : resultado.trim().toUpperCase(java.util.Locale.ROOT);
        if (filtroResultado != null && !List.of("SUCESSO", "NEGADO", "FALHA").contains(filtroResultado)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Resultado de auditoria inválido.");
        }
        String termo = busca == null ? "" : busca.trim();
        if (termo.length() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca deve ter no máximo 100 caracteres.");
        String padrao = termo.isEmpty() ? null : "%" + termo.toLowerCase(java.util.Locale.ROOT) + "%";
        StringBuilder condicoes = new StringBuilder(" where 1 = 1");
        List<Object> argumentos = new ArrayList<>();
        if (filtroRecurso != null) {
            condicoes.append(" and a.recurso = ?");
            argumentos.add(filtroRecurso);
        }
        if (filtroResultado != null) {
            condicoes.append(" and a.resultado = ?");
            argumentos.add(filtroResultado);
        }
        if (padrao != null) {
            condicoes.append(" and lower(concat_ws(' ', a.acao, a.recurso, a.recurso_id, u.nome, u.email, a.justificativa)) like ?");
            argumentos.add(padrao);
        }
        String juncoes = " from auditoria_backoffice a left join administradores_plataforma u on u.id = a.administrador_id";
        Long total = banco.queryForObject("select count(*)" + juncoes + condicoes,
                Long.class, argumentos.toArray());
        List<Object> argumentosPagina = new ArrayList<>(argumentos);
        argumentosPagina.add(tamanho);
        argumentosPagina.add((long) pagina * tamanho);
        List<BackofficeAuditoriaItem> itens = banco.query("""
                select a.id, a.administrador_id, u.nome as administrador, a.acao, a.recurso, a.recurso_id,
                       a.resultado, a.justificativa, (a.ip_hmac is not null) as ip_protegido,
                       a.user_agent, a.criado_em
                """ + juncoes + condicoes + " order by a.criado_em desc, a.id desc limit ? offset ?",
                (rs, row) -> new BackofficeAuditoriaItem(
                rs.getLong("id"), rs.getObject("administrador_id", Long.class), rs.getString("administrador"),
                rs.getString("acao"), rs.getString("recurso"), rs.getString("recurso_id"), rs.getString("resultado"),
                rs.getString("justificativa"), rs.getBoolean("ip_protegido"), rs.getString("user_agent"),
                dataHora(rs.getTimestamp("criado_em"))), argumentosPagina.toArray());
        long quantidade = total == null ? 0 : total;
        return new BackofficePageResponse<>(itens, pagina, tamanho, quantidade,
                (int) Math.ceil(quantidade / (double) tamanho));
    }

    private LocalDateTime dataHora(Timestamp value) { return value == null ? null : value.toLocalDateTime(); }
}
