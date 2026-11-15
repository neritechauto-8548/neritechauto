package com.neritech.saas.produtoServico.controller;

import com.neritech.saas.common.tenancy.TenantAccess;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController @RequestMapping("/v1/fabricantes-pecas") @PreAuthorize("isAuthenticated()")
public class FabricantePecaController {
    private final JdbcTemplate jdbc;
    public FabricantePecaController(JdbcTemplate jdbc) { this.jdbc=jdbc; }
    public record Fabricante(Long id,String descricao,Boolean ativo,Boolean bloqueado,Integer versao) {}
    public record Entrada(String descricao,Boolean ativo,Boolean bloqueado,Integer versao) {}

    @GetMapping @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_fabricante_visualizar_fabricantes') or hasAuthority('perm_fabricante_relatorios_fabricantes') or hasAuthority('perm_fabricante_ativar_desativar_fabricantes')")
    public List<Fabricante> listar(@RequestParam(defaultValue="") String busca,@RequestParam(defaultValue="true") Boolean ativo) {
        return jdbc.query("select id,descricao,ativo,bloqueado,versao from fabricantes_pecas where empresa_id=? and ativo=? and lower(descricao) like lower('%'||?||'%') order by lower(descricao),id",
            (rs,n)->new Fabricante(rs.getLong("id"),rs.getString("descricao"),rs.getBoolean("ativo"),rs.getBoolean("bloqueado"),rs.getInt("versao")),TenantAccess.requireCurrent(),ativo,busca.trim());
    }
    @PutMapping("/{id}/status") @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_fabricante_ativar_desativar_fabricantes')")
    public Fabricante status(@PathVariable Long id,@RequestBody Entrada entrada) {
        if(entrada.versao()==null) throw new ResponseStatusException(HttpStatus.CONFLICT,"Atualize a listagem antes de alterar o fabricante.");
        int atualizados=jdbc.update("update fabricantes_pecas set ativo=?,bloqueado=?,versao=versao+1,data_atualizacao=current_timestamp where id=? and empresa_id=? and versao=?",entrada.ativo(),entrada.bloqueado(),id,TenantAccess.requireCurrent(),entrada.versao());
        if(atualizados!=1) throw new ResponseStatusException(HttpStatus.CONFLICT,"O fabricante foi alterado ou não pertence à empresa atual.");
        return jdbc.queryForObject("select id,descricao,ativo,bloqueado,versao from fabricantes_pecas where id=? and empresa_id=?",
            (rs,n)->new Fabricante(rs.getLong("id"),rs.getString("descricao"),rs.getBoolean("ativo"),rs.getBoolean("bloqueado"),rs.getInt("versao")),id,TenantAccess.requireCurrent());
    }
}
