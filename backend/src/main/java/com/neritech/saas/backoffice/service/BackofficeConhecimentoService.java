package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeArtigoConhecimento;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class BackofficeConhecimentoService {
    private static final List<String> CATEGORIAS = List.of("ACESSO", "CONTA", "COBRANCA", "VEICULOS", "CADASTRO", "SEGURANCA", "OUTRO");
    private final JdbcTemplate banco;

    @Transactional(readOnly = true)
    public BackofficePageResponse<BackofficeArtigoConhecimento> listar(int pagina, int tamanho, String busca, String categoria, Boolean ativo) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100.");
        String termo = busca == null ? "" : busca.trim();
        if (termo.length() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca deve ter no máximo 100 caracteres.");
        String categoriaFiltro = categoria == null || categoria.isBlank() ? null : validarCategoria(categoria);
        StringBuilder where = new StringBuilder(" where 1=1");
        List<Object> args = new ArrayList<>();
        if (categoriaFiltro != null) { where.append(" and categoria=?"); args.add(categoriaFiltro); }
        if (ativo != null) { where.append(" and ativo=?"); args.add(ativo); }
        if (!termo.isEmpty()) { where.append(" and lower(concat_ws(' ', titulo, categoria, conteudo)) like ?"); args.add("%" + termo.toLowerCase(Locale.ROOT) + "%"); }
        Long count = banco.queryForObject("select count(*) from artigos_conhecimento_backoffice" + where, Long.class, args.toArray());
        List<Object> pageArgs = new ArrayList<>(args); pageArgs.add(tamanho); pageArgs.add((long) pagina * tamanho);
        List<BackofficeArtigoConhecimento> itens = banco.query(select() + where + " order by atualizado_em desc, id desc limit ? offset ?", (rs, row) -> mapear(rs), pageArgs.toArray());
        long total = count == null ? 0 : count;
        return new BackofficePageResponse<>(itens, pagina, tamanho, total, (int) Math.ceil(total / (double) tamanho));
    }

    @Transactional(readOnly = true)
    public BackofficeArtigoConhecimento obter(long id) { return buscar(id); }

    @Transactional
    public long criar(String titulo, String categoria, String conteudo, BackofficeIdentity admin) {
        String title = validarTitulo(titulo);
        String category = validarCategoria(categoria);
        String body = validarConteudo(conteudo);
        Long id = banco.queryForObject("""
                insert into artigos_conhecimento_backoffice (titulo, categoria, conteudo, criado_por_id, atualizado_por_id)
                values (?, ?, ?, ?, ?) returning id
                """, Long.class, title, category, body, admin.id(), admin.id());
        auditar(admin, "CRIAR_ARTIGO_SUPORTE", id, "Artigo interno criado: " + title);
        return id;
    }

    @Transactional
    public void atualizar(long id, int versao, String titulo, String categoria, String conteudo, BackofficeIdentity admin) {
        if (versao < 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Versão do artigo inválida.");
        String title = validarTitulo(titulo);
        String category = validarCategoria(categoria);
        String body = validarConteudo(conteudo);
        int alterados = banco.update("""
                update artigos_conhecimento_backoffice set titulo=?, categoria=?, conteudo=?, versao=versao+1,
                    atualizado_em=?, atualizado_por_id=? where id=? and versao=?
                """, title, category, body, Timestamp.valueOf(LocalDateTime.now()), admin.id(), id, versao);
        validarAtualizacao(id, alterados);
        auditar(admin, "EDITAR_ARTIGO_SUPORTE", id, "Artigo interno atualizado: " + title);
    }

    @Transactional
    public void ativar(long id, int versao, boolean ativo, BackofficeIdentity admin) {
        int alterados = banco.update("""
                update artigos_conhecimento_backoffice set ativo=?, versao=versao+1,
                    atualizado_em=?, atualizado_por_id=? where id=? and versao=?
                """, ativo, Timestamp.valueOf(LocalDateTime.now()), admin.id(), id, versao);
        validarAtualizacao(id, alterados);
        auditar(admin, ativo ? "REATIVAR_ARTIGO_SUPORTE" : "DESATIVAR_ARTIGO_SUPORTE", id,
                ativo ? "Artigo interno reativado." : "Artigo interno desativado.");
    }

    private BackofficeArtigoConhecimento buscar(long id) {
        try { return banco.queryForObject(select() + " where id=?", (rs, row) -> mapear(rs), id); }
        catch (org.springframework.dao.EmptyResultDataAccessException ex) { throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Artigo de conhecimento não encontrado."); }
    }

    private String select() { return "select id, titulo, categoria, conteudo, ativo, versao, criado_em, atualizado_em from artigos_conhecimento_backoffice"; }
    private BackofficeArtigoConhecimento mapear(ResultSet rs) throws SQLException { return new BackofficeArtigoConhecimento(rs.getLong("id"), rs.getString("titulo"), rs.getString("categoria"), rs.getString("conteudo"), rs.getBoolean("ativo"), rs.getInt("versao"), dataHora(rs.getTimestamp("criado_em")), dataHora(rs.getTimestamp("atualizado_em"))); }
    private LocalDateTime dataHora(Timestamp value) { return value == null ? null : value.toLocalDateTime(); }
    private String validarTitulo(String value) { String result = value == null ? "" : value.trim(); if (result.length() < 3 || result.length() > 180) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "O título deve ter entre 3 e 180 caracteres."); return result; }
    private String validarConteudo(String value) { String result = value == null ? "" : value.trim(); if (result.length() < 10 || result.length() > 20000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "O conteúdo deve ter entre 10 e 20000 caracteres."); return result; }
    private String validarCategoria(String value) { String result = value == null ? "" : value.trim().toUpperCase(Locale.ROOT); if (!CATEGORIAS.contains(result)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Categoria do artigo inválida."); return result; }
    private void validarAtualizacao(long id, int alterados) { if (alterados == 0) { if (Boolean.TRUE.equals(banco.queryForObject("select exists(select 1 from artigos_conhecimento_backoffice where id=?)", Boolean.class, id))) throw new ResponseStatusException(HttpStatus.CONFLICT, "O artigo foi alterado por outra pessoa. Atualize a tela e tente novamente."); throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Artigo de conhecimento não encontrado."); } }
    private void auditar(BackofficeIdentity admin, String acao, long id, String justificativa) { banco.update("insert into auditoria_backoffice (administrador_id, acao, recurso, recurso_id, resultado, justificativa) values (?, ?, 'CONHECIMENTO_SUPORTE', ?, 'SUCESSO', ?)", admin.id(), acao, Long.toString(id), justificativa.substring(0, Math.min(1000, justificativa.length()))); }
}
