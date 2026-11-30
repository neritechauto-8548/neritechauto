package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeCatalogoImportacao;
import com.neritech.saas.backoffice.dto.BackofficeCatalogoImportacaoItem;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BackofficeCatalogoImportacoesService {
    private final JdbcTemplate banco;

    @Transactional(readOnly = true)
    public BackofficePageResponse<BackofficeCatalogoImportacao> listar(int pagina, int tamanho) {
        validarPagina(pagina, tamanho);
        Long total = banco.queryForObject("select count(*) from catalogo_importacoes", Long.class);
        List<BackofficeCatalogoImportacao> itens = banco.query("""
                select i.id, f.nome as fornecedor, t.nome as tipo_veiculo, i.competencia,
                       i.status, i.etapa, i.descobertos, i.processados, i.inseridos,
                       i.atualizados, i.ignorados, i.com_erro, i.iniciada_em, i.concluida_em,
                       floor(extract(epoch from (coalesce(i.concluida_em, current_timestamp) - i.iniciada_em)))
                           as duracao_segundos,
                       i.checkpoint, i.ultimo_erro, a.nome as criada_por,
                       i.arquivo_nome, i.arquivo_sha256, i.arquivo_tamanho_bytes, i.publicar_no_cadastro
                from catalogo_importacoes i
                join catalogo_fontes f on f.id = i.fonte_id
                left join catalogo_tipos_veiculo t on t.id = i.tipo_veiculo_id
                left join administradores_plataforma a on a.id = i.criada_por
                order by i.iniciada_em desc, i.id desc
                limit ? offset ?
                """, (rs, row) -> mapearImportacao(rs), tamanho, (long) pagina * tamanho);
        return pagina(itens, pagina, tamanho, total);
    }

    @Transactional(readOnly = true)
    public BackofficePageResponse<BackofficeCatalogoImportacaoItem> listarItens(UUID importacaoId, int pagina, int tamanho) {
        validarPagina(pagina, tamanho);
        try {
            banco.queryForObject("select id from catalogo_importacoes where id = ?", UUID.class, importacaoId);
        } catch (EmptyResultDataAccessException inexistente) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Importação não encontrada.");
        }
        Long total = banco.queryForObject(
                "select count(*) from catalogo_importacao_itens where importacao_id = ?", Long.class, importacaoId);
        List<BackofficeCatalogoImportacaoItem> itens = banco.query("""
                select numero_linha, codigo_externo, status, mensagem
                from catalogo_importacao_itens
                where importacao_id = ?
                order by id
                limit ? offset ?
                """, (rs, row) -> new BackofficeCatalogoImportacaoItem(
                rs.getLong("numero_linha"), rs.getString("codigo_externo"),
                rs.getString("status"), rs.getString("mensagem")),
                importacaoId, tamanho, (long) pagina * tamanho);
        return pagina(itens, pagina, tamanho, total);
    }

    private BackofficeCatalogoImportacao mapearImportacao(ResultSet rs) throws SQLException {
        var iniciada = rs.getTimestamp("iniciada_em");
        var concluida = rs.getTimestamp("concluida_em");
        var competencia = rs.getDate("competencia");
        return new BackofficeCatalogoImportacao(
                rs.getObject("id", UUID.class), rs.getString("fornecedor"), rs.getString("tipo_veiculo"),
                competencia == null ? null : competencia.toLocalDate(), rs.getString("status"), rs.getString("etapa"),
                rs.getLong("descobertos"), rs.getLong("processados"), rs.getLong("inseridos"),
                rs.getLong("atualizados"), rs.getLong("ignorados"), rs.getLong("com_erro"),
                iniciada == null ? null : iniciada.toInstant(), concluida == null ? null : concluida.toInstant(),
                Math.max(0, rs.getLong("duracao_segundos")), rs.getString("checkpoint"),
                rs.getString("ultimo_erro"), rs.getString("criada_por"), rs.getString("arquivo_nome"),
                rs.getString("arquivo_sha256"), (Long) rs.getObject("arquivo_tamanho_bytes"),
                rs.getBoolean("publicar_no_cadastro"));
    }

    private void validarPagina(int pagina, int tamanho) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Informe uma página válida e tamanho entre 1 e 100.");
        }
    }

    private <T> BackofficePageResponse<T> pagina(List<T> itens, int pagina, int tamanho, Long total) {
        long quantidade = total == null ? 0 : total;
        return new BackofficePageResponse<>(itens, pagina, tamanho, quantidade,
                (int) Math.ceil(quantidade / (double) tamanho));
    }
}
