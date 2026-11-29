package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.dto.BackofficeUsuarioOficina;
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
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class BackofficeUsuariosOficinaService {
    private static final List<String> SITUACOES = List.of("ATIVO", "INATIVO", "BLOQUEADO", "CONVITE_PENDENTE");
    private final JdbcTemplate banco;

    @Transactional(readOnly = true)
    public BackofficePageResponse<BackofficeUsuarioOficina> listar(int pagina, int tamanho, String busca, String situacao) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100.");
        }
        String termo = busca == null ? "" : busca.trim();
        if (termo.length() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca deve ter no máximo 100 caracteres.");
        String status = situacao == null || situacao.isBlank() ? null : situacao.trim().toUpperCase(Locale.ROOT);
        if (status != null && !SITUACOES.contains(status)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Situação de usuário inválida.");

        StringBuilder filtro = new StringBuilder(" where u.data_exclusao is null");
        List<Object> args = new ArrayList<>();
        if (!termo.isEmpty()) {
            filtro.append(" and lower(concat_ws(' ',u.id,u.nome_completo,u.email,u.login,g.descricao,e.nome_fantasia,e.razao_social)) like ?");
            args.add("%" + termo.toLowerCase(Locale.ROOT) + "%");
        }
        if (status != null) {
            switch (status) {
                case "ATIVO" -> filtro.append(" and u.ativo=true and coalesce(u.bloqueado,false)=false and coalesce(u.convite_pendente,false)=false");
                case "INATIVO" -> filtro.append(" and u.ativo=false and coalesce(u.convite_pendente,false)=false");
                case "BLOQUEADO" -> filtro.append(" and u.bloqueado=true");
                case "CONVITE_PENDENTE" -> filtro.append(" and u.convite_pendente=true");
                default -> throw new IllegalStateException("Situação validada sem regra correspondente.");
            }
        }
        String from = " from usuarios u join empresa e on e.id=u.empresa_id left join grupos_usuarios g on g.id=u.grupo_id and g.empresa_id=u.empresa_id";
        long total = banco.queryForObject("select count(*)" + from + filtro, Long.class, args.toArray());
        List<Object> pageArgs = new ArrayList<>(args); pageArgs.add(tamanho); pageArgs.add((long) pagina * tamanho);
        List<BackofficeUsuarioOficina> itens = banco.query("""
                select u.id,u.empresa_id,coalesce(nullif(e.nome_fantasia,''),e.razao_social,'Empresa sem nome') empresa,
                    u.nome_completo,u.email,u.login,g.descricao grupo,
                    case when u.convite_pendente then 'CONVITE_PENDENTE'
                         when u.bloqueado then 'BLOQUEADO'
                         when u.ativo then 'ATIVO' else 'INATIVO' end situacao,
                    count(distinct s.id) sessoes_ativas,u.ultimo_acesso,u.data_cadastro
                """ + from + " left join sessoes_usuario s on s.usuario_id=u.id and s.empresa_id=u.empresa_id"
                + " and s.ativo=true and (s.data_expiracao is null or s.data_expiracao>current_timestamp)"
                + filtro + " group by u.id,e.id,g.id order by e.id,u.nome_completo,u.id limit ? offset ?",
                (rs, row) -> new BackofficeUsuarioOficina(rs.getLong("id"), rs.getLong("empresa_id"),
                        rs.getString("empresa"), rs.getString("nome_completo"), rs.getString("email"),
                        rs.getString("login"), rs.getString("grupo"), rs.getString("situacao"),
                        rs.getLong("sessoes_ativas"), dataHora(rs.getTimestamp("ultimo_acesso")),
                        dataHora(rs.getTimestamp("data_cadastro"))), pageArgs.toArray());
        return new BackofficePageResponse<>(itens, pagina, tamanho, total,
                (int) Math.ceil(total / (double) tamanho));
    }

    private LocalDateTime dataHora(Timestamp value) { return value == null ? null : value.toLocalDateTime(); }
}
