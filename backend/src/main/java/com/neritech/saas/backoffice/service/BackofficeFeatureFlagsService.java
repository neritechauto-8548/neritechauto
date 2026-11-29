package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeFeatureFlag;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class BackofficeFeatureFlagsService {
    private static final Pattern CODIGO = Pattern.compile("^[a-z][a-z0-9]*(\\.[a-z][a-z0-9_-]*)+$");
    private final JdbcTemplate banco;

    @Transactional(readOnly = true)
    public List<BackofficeFeatureFlag> listar(String busca) {
        String termo = busca == null ? "" : busca.trim();
        if (termo.length() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca deve ter no máximo 100 caracteres.");
        if (termo.isEmpty()) return banco.query(select() + " order by habilitada desc, codigo", (rs, row) -> mapear(rs));
        String like = "%" + termo.toLowerCase(Locale.ROOT) + "%";
        return banco.query(select() + " where lower(concat_ws(' ', codigo, nome, descricao)) like ? order by habilitada desc, codigo",
                (rs, row) -> mapear(rs), like);
    }

    /** Returns false for unknown keys so a newly introduced capability remains off by default. */
    @Transactional(readOnly = true)
    public boolean habilitada(String codigo) {
        String chave = validarCodigo(codigo);
        return Boolean.TRUE.equals(banco.queryForObject(
                "select exists(select 1 from feature_flags_backoffice where codigo=? and habilitada)",
                Boolean.class, chave));
    }

    @Transactional
    public BackofficeFeatureFlag criar(String codigo, String nome, String descricao, BackofficeIdentity administrador) {
        String chave = validarCodigo(codigo);
        String titulo = validarTexto(nome, 3, 120, "O nome deve ter entre 3 e 120 caracteres.");
        String detalhe = validarTexto(descricao, 10, 500, "A descrição deve ter entre 10 e 500 caracteres.");
        try {
            Long id = banco.queryForObject("""
                    insert into feature_flags_backoffice (codigo, nome, descricao, habilitada, criado_por_id, atualizado_por_id)
                    values (?, ?, ?, false, ?, ?) returning id
                    """, Long.class, chave, titulo, detalhe, administrador.id(), administrador.id());
            auditar(administrador, "CRIAR_FEATURE_FLAG", id, "Flag criada desabilitada: " + chave);
            return obter(id);
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe uma feature flag com esse código.");
        }
    }

    @Transactional
    public void alterarEstado(long id, int versao, boolean habilitada, String justificativa, BackofficeIdentity administrador) {
        if (versao < 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Versão da feature flag inválida.");
        String motivo = validarTexto(justificativa, 10, 1000, "A justificativa deve ter entre 10 e 1000 caracteres.");
        int atualizados = banco.update("""
                update feature_flags_backoffice set habilitada=?, versao=versao+1,
                    atualizado_em=CURRENT_TIMESTAMP, atualizado_por_id=? where id=? and versao=?
                """, habilitada, administrador.id(), id, versao);
        if (atualizados == 0) {
            boolean existe = Boolean.TRUE.equals(banco.queryForObject("select exists(select 1 from feature_flags_backoffice where id=?)", Boolean.class, id));
            if (!existe) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Feature flag não encontrada.");
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A feature flag foi alterada por outra pessoa. Atualize a tela e tente novamente.");
        }
        BackofficeFeatureFlag flag = obter(id);
        auditar(administrador, habilitada ? "HABILITAR_FEATURE_FLAG" : "DESABILITAR_FEATURE_FLAG",
                id, "Código " + flag.codigo() + ". Justificativa: " + motivo);
    }

    private BackofficeFeatureFlag obter(long id) {
        return banco.queryForObject(select() + " where id=?", (rs, row) -> mapear(rs), id);
    }

    private String select() {
        return "select id,codigo,nome,descricao,habilitada,versao,atualizado_em from feature_flags_backoffice";
    }

    private BackofficeFeatureFlag mapear(ResultSet rs) throws SQLException {
        Timestamp atualizado = rs.getTimestamp("atualizado_em");
        return new BackofficeFeatureFlag(rs.getLong("id"), rs.getString("codigo"), rs.getString("nome"),
                rs.getString("descricao"), rs.getBoolean("habilitada"), rs.getInt("versao"),
                atualizado == null ? null : atualizado.toLocalDateTime());
    }

    private String validarCodigo(String value) {
        String result = value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
        if (result.length() > 120 || !CODIGO.matcher(result).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use um código em formato domínio.recurso, com letras minúsculas, números, ponto, hífen ou sublinhado.");
        }
        return result;
    }

    private String validarTexto(String value, int minimo, int maximo, String mensagem) {
        String result = value == null ? "" : value.trim();
        if (result.length() < minimo || result.length() > maximo) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
        return result;
    }

    private void auditar(BackofficeIdentity administrador, String acao, long id, String justificativa) {
        banco.update("insert into auditoria_backoffice(administrador_id,acao,recurso,recurso_id,resultado,justificativa) values(?,?, 'FEATURE_FLAG',?,'SUCESSO',?)",
                administrador.id(), acao, Long.toString(id), justificativa.substring(0, Math.min(1000, justificativa.length())));
    }
}
