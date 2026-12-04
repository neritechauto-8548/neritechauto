package com.neritech.saas.importacoes.controller;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.UNPROCESSABLE_ENTITY;

@RestController
@RequestMapping("/v1/importacoes/execucoes")
@PreAuthorize("hasRole('ADMIN') or hasAnyAuthority('GERAL_CONFIG_SISTEMA','PS_INC_SERV','PS_INC_FORN','FORNECEDOR_CRIAR','perm_plano_contas_adicionar_planos_contas','perm_plano_contas_cadastro_planos_conta')")
public class ImportacaoExecucaoController {
    private final JdbcTemplate jdbc;
    private final UsuarioService usuarios;

    public ImportacaoExecucaoController(JdbcTemplate jdbc, UsuarioService usuarios) {
        this.jdbc = jdbc;
        this.usuarios = usuarios;
    }

    public record Execucao(long id, String tipo, String nomeArquivo, String status,
                           int quantidadeSolicitada, int quantidadeImportada,
                           String mensagem, java.time.LocalDateTime inicio,
                           java.time.LocalDateTime fim) {}
    public record Historico(List<Execucao> registros, int total) {}

    @GetMapping
    public Historico listar(
            @RequestParam(required = false) String tipo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate) {
        validarFiltro(tipo, desde, ate);
        Long empresaId = TenantAccess.requireCurrent();
        Long usuarioId = usuarios.getCurrentUser().getId();
        String tipoFiltro = tipo == null || tipo.isBlank() ? null : tipo.trim().toUpperCase(Locale.ROOT);
        String inicio = desde == null ? null : desde.toString();
        String fim = ate == null ? null : ate.plusDays(1).toString();
        List<Execucao> registros = jdbc.query("""
            select id, tipo_importacao, nome_arquivo, status, quantidade_solicitada,
                   quantidade_importada, mensagem_segura, inicio, fim
              from importacoes_execucoes
             where empresa_id=? and usuario_id=?
               and (cast(? as varchar) is null or tipo_importacao=?)
               and (cast(? as date) is null or inicio >= cast(? as date))
               and (cast(? as date) is null or inicio < cast(? as date))
             order by inicio desc, id desc
             limit 100
            """, (rs, row) -> mapear(rs), empresaId, usuarioId,
                tipoFiltro, tipoFiltro, inicio, inicio, fim, fim);
        Integer total = jdbc.queryForObject("""
            select count(*) from importacoes_execucoes
             where empresa_id=? and usuario_id=?
               and (cast(? as varchar) is null or tipo_importacao=?)
               and (cast(? as date) is null or inicio >= cast(? as date))
               and (cast(? as date) is null or inicio < cast(? as date))
            """, Integer.class, empresaId, usuarioId, tipoFiltro, tipoFiltro, inicio, inicio, fim, fim);
        return new Historico(registros, total == null ? 0 : total);
    }

    @GetMapping("/{id}")
    public Execucao obter(@PathVariable long id) {
        Long empresaId = TenantAccess.requireCurrent();
        Long usuarioId = usuarios.getCurrentUser().getId();
        List<Execucao> registros = jdbc.query("""
            select id, tipo_importacao, nome_arquivo, status, quantidade_solicitada,
                   quantidade_importada, mensagem_segura, inicio, fim
              from importacoes_execucoes where id=? and empresa_id=? and usuario_id=?
            """, (rs, row) -> mapear(rs), id, empresaId, usuarioId);
        if (registros.isEmpty()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND);
        return registros.getFirst();
    }

    private static void validarFiltro(String tipo, LocalDate desde, LocalDate ate) {
        if (tipo != null && !tipo.isBlank() && !List.of("SERVICOS", "FORNECEDORES", "PLANO_CONTAS").contains(tipo.trim().toUpperCase(Locale.ROOT))) {
            throw new ResponseStatusException(UNPROCESSABLE_ENTITY, "Tipo de importação inválido.");
        }
        if (desde != null && ate != null && desde.isAfter(ate)) {
            throw new ResponseStatusException(UNPROCESSABLE_ENTITY, "O início do período deve ser anterior ao fim.");
        }
        if (desde != null && ate != null && ate.toEpochDay() - desde.toEpochDay() > 366) {
            throw new ResponseStatusException(UNPROCESSABLE_ENTITY, "O período máximo do histórico é de 366 dias.");
        }
    }

    private static Execucao mapear(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new Execucao(rs.getLong("id"), rs.getString("tipo_importacao"), rs.getString("nome_arquivo"),
            rs.getString("status"), rs.getInt("quantidade_solicitada"), rs.getInt("quantidade_importada"),
            rs.getString("mensagem_segura"), rs.getTimestamp("inicio").toLocalDateTime(),
            rs.getTimestamp("fim") == null ? null : rs.getTimestamp("fim").toLocalDateTime());
    }
}
