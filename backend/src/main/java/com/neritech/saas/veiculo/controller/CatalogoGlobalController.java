package com.neritech.saas.veiculo.controller;

import com.neritech.saas.veiculo.dto.AnoCatalogoGlobalResponse;
import com.neritech.saas.veiculo.dto.OpcaoCatalogoGlobalResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/v1/catalogo/veiculos")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
@Tag(name = "Catálogo global de veículos", description = "Consultas autenticadas ao catálogo compartilhado")
public class CatalogoGlobalController {
    private final JdbcTemplate banco;

    @GetMapping("/tipos")
    @Operation(summary = "Listar tipos de veículo ativos no catálogo global")
    public List<OpcaoCatalogoGlobalResponse> tipos() {
        return banco.query("""
                select t.id, t.nome, t.codigo_fonte from catalogo_tipos_veiculo t
                join catalogo_fontes f on f.id = t.fonte_id and f.ativo = true and f.situacao_licenca = 'VALIDADA'
                where t.ativo = true order by t.nome
                """, (rs, row) -> new OpcaoCatalogoGlobalResponse(rs.getLong("id"), rs.getString("nome"), rs.getString("codigo_fonte")));
    }

    @GetMapping("/tipos/{tipoId}/marcas")
    @Operation(summary = "Listar marcas aprovadas de um tipo de veículo")
    public List<OpcaoCatalogoGlobalResponse> marcas(@PathVariable long tipoId,
                                                   @RequestParam(defaultValue = "") String busca) {
        String termo = termo(busca);
        return banco.query("""
                select m.id, m.nome, m.codigo_fonte from catalogo_marcas m
                join catalogo_fontes f on f.id = m.fonte_id and f.ativo = true and f.situacao_licenca = 'VALIDADA'
                where m.tipo_veiculo_id = ? and m.situacao = 'ATIVO' and m.revisao = 'APROVADA'
                  and (? = '%%' or lower(m.nome) like ?)
                order by m.nome limit 100
                """, (rs, row) -> new OpcaoCatalogoGlobalResponse(rs.getLong("id"), rs.getString("nome"), rs.getString("codigo_fonte")),
                tipoId, termo, termo);
    }

    @GetMapping("/marcas/{marcaId}/modelos")
    @Operation(summary = "Listar modelos aprovados de uma marca")
    public List<OpcaoCatalogoGlobalResponse> modelos(@PathVariable long marcaId,
                                                    @RequestParam(defaultValue = "") String busca) {
        String termo = termo(busca);
        return banco.query("""
                select m.id, m.nome, m.codigo_fonte from catalogo_modelos m
                join catalogo_marcas ma on ma.id = m.marca_id and ma.situacao = 'ATIVO' and ma.revisao = 'APROVADA'
                join catalogo_fontes f on f.id = m.fonte_id and f.ativo = true and f.situacao_licenca = 'VALIDADA'
                where m.marca_id = ? and m.situacao = 'ATIVO' and m.revisao = 'APROVADA'
                  and (? = '%%' or lower(m.nome) like ?)
                order by m.nome limit 100
                """, (rs, row) -> new OpcaoCatalogoGlobalResponse(rs.getLong("id"), rs.getString("nome"), rs.getString("codigo_fonte")),
                marcaId, termo, termo);
    }

    @GetMapping("/modelos/{modeloId}/anos")
    @Operation(summary = "Listar anos-modelo aprovados, sem confundir fabricação e modelo")
    public List<AnoCatalogoGlobalResponse> anos(@PathVariable long modeloId) {
        return banco.query("""
                select a.id, a.descricao, a.ano_modelo, a.codigo_fipe from catalogo_anos_modelo a
                join catalogo_modelos m on m.id = a.modelo_id and m.situacao = 'ATIVO' and m.revisao = 'APROVADA'
                join catalogo_fontes f on f.id = a.fonte_id and f.ativo = true and f.situacao_licenca = 'VALIDADA'
                where a.modelo_id = ? and a.situacao = 'ATIVO' and a.revisao = 'APROVADA'
                order by a.ano_modelo desc nulls last, a.descricao
                """, (rs, row) -> {
                    Number anoModelo = (Number) rs.getObject("ano_modelo");
                    return new AnoCatalogoGlobalResponse(rs.getLong("id"), rs.getString("descricao"),
                            anoModelo == null ? null : anoModelo.intValue(), rs.getString("codigo_fipe"));
                }, modeloId);
    }

    private String termo(String busca) {
        String valor = busca == null ? "" : busca.trim().toLowerCase();
        if (valor.length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A pesquisa deve ter no máximo 120 caracteres.");
        }
        return valor.isEmpty() ? "%%" : "%" + valor + "%";
    }
}
