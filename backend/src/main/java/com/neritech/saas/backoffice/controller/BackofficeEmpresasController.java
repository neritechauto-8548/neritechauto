package com.neritech.saas.backoffice.controller;

import com.neritech.saas.backoffice.dto.BackofficeEmpresaResumo;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/v1/backoffice/empresas")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('empresas.visualizar')")
@Tag(name = "Backoffice — empresas")
public class BackofficeEmpresasController {
    private final JdbcTemplate banco;

    @GetMapping
    @Operation(summary = "Pesquisar oficinas com paginação administrativa")
    public BackofficePageResponse<BackofficeEmpresaResumo> listar(
            @RequestParam(defaultValue = "") String busca,
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "25") int tamanho) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100.");
        }
        String termo = "%" + busca.trim().toLowerCase() + "%";
        Long total = banco.queryForObject("""
                select count(*) from empresa e
                where ? = '%%' or lower(concat_ws(' ', e.nome_fantasia, e.razao_social, e.cnpj, e.email, e.telefone)) like ?
                """, Long.class, termo, termo);
        List<BackofficeEmpresaResumo> itens = banco.query("""
                select e.id, e.nome_fantasia, e.razao_social, e.cnpj, e.email, e.telefone, e.ativo, e.data_cadastro
                from empresa e
                where ? = '%%' or lower(concat_ws(' ', e.nome_fantasia, e.razao_social, e.cnpj, e.email, e.telefone)) like ?
                order by e.data_cadastro desc nulls last, e.id desc
                limit ? offset ?
                """, (rs, row) -> new BackofficeEmpresaResumo(
                rs.getLong("id"), rs.getString("nome_fantasia"), rs.getString("razao_social"),
                rs.getString("cnpj"), rs.getString("email"), rs.getString("telefone"),
                rs.getBoolean("ativo"), rs.getTimestamp("data_cadastro") == null ? null
                        : rs.getTimestamp("data_cadastro").toLocalDateTime()),
                termo, termo, tamanho, (long) pagina * tamanho);
        long quantidade = total == null ? 0 : total;
        return new BackofficePageResponse<>(itens, pagina, tamanho, quantidade,
                (int) Math.ceil(quantidade / (double) tamanho));
    }
}
