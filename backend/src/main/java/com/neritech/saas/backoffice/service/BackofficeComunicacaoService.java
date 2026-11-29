package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeComunicacao;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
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
public class BackofficeComunicacaoService {
    private final JdbcTemplate banco;

    @Transactional(readOnly = true)
    public BackofficePageResponse<BackofficeComunicacao.Comunicado> listarComunicados(
            int pagina, int tamanho, String busca, String status) {
        validarPaginacao(pagina, tamanho);
        String termo = termo(busca);
        String estado = enumFiltro(status, List.of("RASCUNHO", "ARQUIVADO"), "status");
        StringBuilder filtro = new StringBuilder(" where 1=1");
        List<Object> argumentos = new ArrayList<>();
        if (!termo.isEmpty()) { filtro.append(" and lower(concat_ws(' ', c.titulo, c.conteudo)) like ?"); argumentos.add("%" + termo.toLowerCase(Locale.ROOT) + "%"); }
        if (estado != null) { filtro.append(" and c.status=?"); argumentos.add(estado); }
        String from = " from comunicados_backoffice c left join planos_assinatura p on p.id=c.plano_id left join empresa e on e.id=c.empresa_id";
        long total = banco.queryForObject("select count(*)" + from + filtro, Long.class, argumentos.toArray());
        List<Object> paginaArgs = new ArrayList<>(argumentos); paginaArgs.add(tamanho); paginaArgs.add((long) pagina * tamanho);
        List<BackofficeComunicacao.Comunicado> itens = banco.query(selectComunicado() + from + filtro
                + " order by c.atualizado_em desc,c.id desc limit ? offset ?", (rs, row) -> new BackofficeComunicacao.Comunicado(
                rs.getLong("id"), rs.getString("titulo"), rs.getString("conteudo"), rs.getString("audiencia"),
                (Long) rs.getObject("plano_id"), rs.getString("plano"), (Long) rs.getObject("empresa_id"),
                rs.getString("empresa"), rs.getString("status"), rs.getInt("versao"),
                dataHora(rs.getTimestamp("criado_em")), dataHora(rs.getTimestamp("atualizado_em"))), paginaArgs.toArray());
        return page(itens, pagina, tamanho, total);
    }

    @Transactional
    public long criarComunicado(String titulo, String conteudo, String audiencia, Long planoId, Long empresaId,
                                BackofficeIdentity admin) {
        Alvo alvo = validarAlvo(audiencia, planoId, empresaId);
        validarTexto(titulo, 3, 180, "título"); validarTexto(conteudo, 10, 20000, "conteúdo");
        Long id = banco.queryForObject("""
                insert into comunicados_backoffice (titulo,conteudo,audiencia,plano_id,empresa_id,criado_por,atualizado_por)
                values (?,?,?,?,?,?,?) returning id
                """, Long.class, titulo.trim(), conteudo.trim(), alvo.audiencia(), alvo.planoId(), alvo.empresaId(), admin.id(), admin.id());
        auditar(admin, "CRIAR_COMUNICADO_RASCUNHO", id, "Rascunho de comunicado criado; nenhum envio foi iniciado.");
        return id;
    }

    @Transactional
    public void atualizarComunicado(long id, String titulo, String conteudo, String audiencia, Long planoId,
                                    Long empresaId, int versao, BackofficeIdentity admin) {
        Alvo alvo = validarAlvo(audiencia, planoId, empresaId);
        validarTexto(titulo, 3, 180, "título"); validarTexto(conteudo, 10, 20000, "conteúdo");
        int alterados = banco.update("""
                update comunicados_backoffice set titulo=?,conteudo=?,audiencia=?,plano_id=?,empresa_id=?,
                    versao=versao+1,atualizado_por=?,atualizado_em=current_timestamp
                where id=? and versao=? and status='RASCUNHO'
                """, titulo.trim(), conteudo.trim(), alvo.audiencia(), alvo.planoId(), alvo.empresaId(), admin.id(), id, versao);
        if (alterados == 0) conflitoOuNaoEncontrado("comunicado", id);
        auditar(admin, "EDITAR_COMUNICADO_RASCUNHO", id, "Rascunho de comunicado atualizado.");
    }

    @Transactional
    public void arquivarComunicado(long id, int versao, boolean arquivado, BackofficeIdentity admin) {
        int alterados = banco.update("""
                update comunicados_backoffice set status=?,versao=versao+1,atualizado_por=?,atualizado_em=current_timestamp
                where id=? and versao=? and status=?
                """, arquivado ? "ARQUIVADO" : "RASCUNHO", admin.id(), id, versao,
                arquivado ? "RASCUNHO" : "ARQUIVADO");
        if (alterados == 0) conflitoOuNaoEncontrado("comunicado", id);
        auditar(admin, arquivado ? "ARQUIVAR_COMUNICADO" : "REABRIR_COMUNICADO", id,
                arquivado ? "Rascunho arquivado." : "Rascunho reaberto para edição.");
    }

    @Transactional(readOnly = true)
    public BackofficePageResponse<BackofficeComunicacao.ModeloEmail> listarModelos(
            int pagina, int tamanho, String busca, Boolean ativo) {
        validarPaginacao(pagina, tamanho);
        String termo = termo(busca);
        StringBuilder filtro = new StringBuilder(" where 1=1"); List<Object> args = new ArrayList<>();
        if (!termo.isEmpty()) { filtro.append(" and lower(concat_ws(' ',codigo,nome,assunto,corpo_texto)) like ?"); args.add("%" + termo.toLowerCase(Locale.ROOT) + "%"); }
        if (ativo != null) { filtro.append(" and ativo=?"); args.add(ativo); }
        long total = banco.queryForObject("select count(*) from modelos_email_backoffice" + filtro, Long.class, args.toArray());
        List<Object> pageArgs = new ArrayList<>(args); pageArgs.add(tamanho); pageArgs.add((long) pagina * tamanho);
        List<BackofficeComunicacao.ModeloEmail> itens = banco.query("""
                select id,codigo,nome,assunto,corpo_texto,ativo,versao,criado_em,atualizado_em
                from modelos_email_backoffice
                """ + filtro + " order by atualizado_em desc,id desc limit ? offset ?", (rs, row) ->
                new BackofficeComunicacao.ModeloEmail(rs.getLong("id"), rs.getString("codigo"), rs.getString("nome"),
                        rs.getString("assunto"), rs.getString("corpo_texto"), rs.getBoolean("ativo"), rs.getInt("versao"),
                        dataHora(rs.getTimestamp("criado_em")), dataHora(rs.getTimestamp("atualizado_em"))), pageArgs.toArray());
        return page(itens, pagina, tamanho, total);
    }

    @Transactional
    public long criarModelo(String codigo, String nome, String assunto, String corpo, BackofficeIdentity admin) {
        String chave = validarCodigo(codigo); validarTexto(nome, 3, 120, "nome"); validarTexto(assunto, 3, 180, "assunto"); validarTexto(corpo, 10, 20000, "corpo do modelo");
        try {
            Long id = banco.queryForObject("""
                    insert into modelos_email_backoffice(codigo,nome,assunto,corpo_texto,criado_por,atualizado_por)
                    values(?,?,?,?,?,?) returning id
                    """, Long.class, chave, nome.trim(), assunto.trim(), corpo.trim(), admin.id(), admin.id());
            auditar(admin, "CRIAR_MODELO_EMAIL", id, "Modelo de e-mail salvo como rascunho; nenhum envio foi iniciado.");
            return id;
        } catch (org.springframework.dao.DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe um modelo com esse código.");
        }
    }

    @Transactional
    public void atualizarModelo(long id, String nome, String assunto, String corpo, int versao, BackofficeIdentity admin) {
        validarTexto(nome, 3, 120, "nome"); validarTexto(assunto, 3, 180, "assunto"); validarTexto(corpo, 10, 20000, "corpo do modelo");
        int count = banco.update("""
                update modelos_email_backoffice set nome=?,assunto=?,corpo_texto=?,versao=versao+1,
                    atualizado_por=?,atualizado_em=current_timestamp where id=? and versao=?
                """, nome.trim(), assunto.trim(), corpo.trim(), admin.id(), id, versao);
        if (count == 0) conflitoOuNaoEncontrado("modelo de e-mail", id);
        auditar(admin, "EDITAR_MODELO_EMAIL", id, "Modelo de e-mail atualizado.");
    }

    @Transactional
    public void ativarModelo(long id, int versao, boolean ativo, BackofficeIdentity admin) {
        int count = banco.update("""
                update modelos_email_backoffice set ativo=?,versao=versao+1,atualizado_por=?,atualizado_em=current_timestamp
                where id=? and versao=? and ativo<>?
                """, ativo, admin.id(), id, versao, ativo);
        if (count == 0) conflitoOuNaoEncontrado("modelo de e-mail", id);
        auditar(admin, ativo ? "ATIVAR_MODELO_EMAIL" : "DESATIVAR_MODELO_EMAIL", id,
                ativo ? "Modelo de e-mail ativado para composição." : "Modelo de e-mail desativado.");
    }

    @Transactional(readOnly = true)
    public BackofficeComunicacao.Opcoes opcoes(String busca) {
        List<BackofficeComunicacao.Opcao> planos = banco.query("select id,nome from planos_assinatura order by nome,id",
                (rs, row) -> new BackofficeComunicacao.Opcao(rs.getLong("id"), rs.getString("nome")));
        String termo = termo(busca);
        String filtroEmpresa = termo.isEmpty() ? "" : "where lower(concat_ws(' ',nome_fantasia,razao_social,id)) like ?";
        List<Object> argumentos = termo.isEmpty() ? List.of() : List.of("%" + termo.toLowerCase(Locale.ROOT) + "%");
        List<BackofficeComunicacao.Opcao> empresas = banco.query("""
                select id,coalesce(nullif(nome_fantasia,''),razao_social,'Empresa sem nome') nome
                from empresa
                """ + filtroEmpresa + " order by nome,id limit 50",
                (rs, row) -> new BackofficeComunicacao.Opcao(rs.getLong("id"), rs.getString("nome")), argumentos.toArray());
        return new BackofficeComunicacao.Opcoes(planos, empresas);
    }

    private Alvo validarAlvo(String audience, Long planId, Long companyId) {
        String tipo = enumObrigatorio(audience, List.of("TODAS_EMPRESAS", "PLANO", "EMPRESA"), "audiência");
        if (tipo.equals("TODAS_EMPRESAS")) {
            if (planId != null || companyId != null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Audiência geral não aceita plano nem empresa.");
            return new Alvo(tipo, null, null);
        }
        if (tipo.equals("PLANO")) {
            if (planId == null || companyId != null || !exists("select exists(select 1 from planos_assinatura where id=?)", planId)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecione um plano válido para a audiência.");
            return new Alvo(tipo, planId, null);
        }
        if (companyId == null || planId != null || !exists("select exists(select 1 from empresa where id=?)", companyId)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecione uma empresa válida para a audiência.");
        return new Alvo(tipo, null, companyId);
    }

    private boolean exists(String sql, long id) { return Boolean.TRUE.equals(banco.queryForObject(sql, Boolean.class, id)); }
    private String selectComunicado() { return "select c.id,c.titulo,c.conteudo,c.audiencia,c.plano_id,p.nome plano,c.empresa_id,coalesce(nullif(e.nome_fantasia,''),e.razao_social) empresa,c.status,c.versao,c.criado_em,c.atualizado_em"; }
    private <T> BackofficePageResponse<T> page(List<T> items, int page, int size, long total) { return new BackofficePageResponse<>(items, page, size, total, (int) Math.ceil(total / (double) size)); }
    private void validarPaginacao(int page, int size) { if (page < 0 || size < 1 || size > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100."); }
    private String termo(String value) { String result = value == null ? "" : value.trim(); if (result.length() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca deve ter no máximo 100 caracteres."); return result; }
    private void validarTexto(String value, int min, int max, String campo) { if (value == null || value.trim().length() < min || value.trim().length() > max) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "O campo " + campo + " deve ter entre " + min + " e " + max + " caracteres."); }
    private String validarCodigo(String value) { String code = value == null ? "" : value.trim().toUpperCase(Locale.ROOT); if (!code.matches("[A-Z][A-Z0-9_]{2,79}")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use um código iniciado por letra e contendo somente letras, números e sublinhado."); return code; }
    private String enumFiltro(String value, List<String> valid, String field) { return value == null || value.isBlank() ? null : enumObrigatorio(value, valid, field); }
    private String enumObrigatorio(String value, List<String> valid, String field) { String normalized = value == null ? "" : value.trim().toUpperCase(Locale.ROOT); if (!valid.contains(normalized)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Valor de " + field + " inválido."); return normalized; }
    private LocalDateTime dataHora(Timestamp value) { return value == null ? null : value.toLocalDateTime(); }
    private void conflitoOuNaoEncontrado(String tipo, long id) {
        Integer total = banco.queryForObject("select count(*) from " + (tipo.equals("comunicado") ? "comunicados_backoffice" : "modelos_email_backoffice") + " where id=?", Integer.class, id);
        if (total == null || total == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Registro não encontrado.");
        throw new ResponseStatusException(HttpStatus.CONFLICT, "O registro foi alterado por outra pessoa ou não permite essa operação. Atualize a tela.");
    }
    private void auditar(BackofficeIdentity admin, String action, long id, String reason) {
        banco.update("insert into auditoria_backoffice(administrador_id,acao,recurso,recurso_id,resultado,justificativa) values(?,?, 'COMUNICACAO',?,'SUCESSO',?)", admin.id(), action, Long.toString(id), reason);
    }
    private record Alvo(String audiencia, Long planoId, Long empresaId) {}
}
