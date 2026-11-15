package com.neritech.saas.produtoServico.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/v1/cotacoes")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_cotacao_visualizar_cotacoes') or hasAuthority('perm_cotacao_cotacoes') or hasAuthority('perm_cotacao_adicionar_cotacao')")
public class CotacaoController {
    private final JdbcTemplate jdbc;
    public CotacaoController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record ItemRequest(Long id, Long produtoId, Long ordemServicoId, String numeroOs, @NotBlank String tipo,
                              @NotBlank String descricao, String codigoInterno, String fabricante,
                              String marcaModelo, @NotNull @Positive BigDecimal quantidade) {}
    public record CotacaoRequest(@NotNull Long empresaId, @NotNull Long funcionarioId,
                                 @NotNull LocalDate dataCriacao, boolean vincularMarcaModelo,
                                 List<@Valid ItemRequest> itens) {}
    public record FornecedorRequest(@NotNull List<Long> fornecedorIds) {}

    @GetMapping
    public List<Map<String,Object>> listar(@RequestParam Long empresaId, @RequestParam(required=false) String search) {
        String termo = search == null ? "" : search.trim();
        return jdbc.query("""
            SELECT c.id,c.data_criacao,c.situacao,c.empresa_id,c.funcionario_id,f.nome_completo funcionario,COALESCE(e.nome_fantasia,e.razao_social,'') empresa,
                   'Cotação: '||c.id codigo, (SELECT COUNT(*) FROM itens_cotacao i WHERE i.cotacao_id=c.id) total_itens
            FROM cotacoes c JOIN funcionarios f ON f.id=c.funcionario_id AND f.empresa_id=c.empresa_id JOIN empresa e ON e.id=c.empresa_id
            WHERE c.empresa_id=? AND (?='' OR CAST(c.id AS text) LIKE '%'||?||'%' OR LOWER(f.nome_completo) LIKE LOWER('%'||?||'%'))
            ORDER BY c.data_criacao DESC,c.id DESC
            """, (rs,n)-> { Map<String,Object> m=new LinkedHashMap<>(); m.put("id",rs.getLong("id")); m.put("dataCriacao",rs.getDate("data_criacao").toLocalDate()); m.put("situacao",rs.getString("situacao")); m.put("empresaId",rs.getLong("empresa_id")); m.put("funcionarioId",rs.getLong("funcionario_id")); m.put("funcionario",rs.getString("funcionario"));m.put("empresa",rs.getString("empresa")); m.put("codigo",rs.getString("codigo")); m.put("totalItens",rs.getInt("total_itens")); return m; }, empresaId, termo, termo, termo);
    }

    @GetMapping("/opcoes/empresa")
    public Map<String,Object> empresa(@RequestParam Long empresaId) {
        return jdbc.query("SELECT id,COALESCE(nome_fantasia,razao_social,'') nome FROM empresa WHERE id=?",rs->{if(!rs.next())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Empresa não encontrada");return Map.of("id",rs.getLong("id"),"nome",rs.getString("nome"));},empresaId);
    }

    @GetMapping("/opcoes/funcionarios")
    public List<Map<String,Object>> funcionarios(@RequestParam Long empresaId) {
        return jdbc.query("SELECT id,nome_completo nome FROM funcionarios WHERE empresa_id=? AND (status IS NULL OR status='ATIVO') ORDER BY nome_completo", (rs,n)->Map.of("id",rs.getLong("id"),"nome",rs.getString("nome")), empresaId);
    }

    @GetMapping("/opcoes/fornecedores")
    public List<Map<String,Object>> fornecedores(@RequestParam Long empresaId, @RequestParam(required=false) String search) {
        String termo=search==null?"":search.trim();
        return jdbc.query("SELECT id,nome_fantasia FROM fornecedores WHERE empresa_id=? AND ativo=true AND (?='' OR LOWER(nome_fantasia) LIKE LOWER('%'||?||'%')) ORDER BY nome_fantasia LIMIT 500",
            (rs,n)->Map.of("id",rs.getLong("id"),"nome",rs.getString("nome_fantasia")),empresaId,termo,termo);
    }

    @GetMapping("/opcoes-os")
    public List<Map<String,Object>> opcoesOs(@RequestParam Long empresaId,@RequestParam(required=false) String search) {
        String termo=search==null?"":search.trim();
        return jdbc.query("""
            SELECT i.id, i.produto_id, i.ordem_servico_id, os.numero_os,
                   COALESCE(i.descricao,p.nome,'Item da ordem de serviço') descricao,
                   p.codigo_interno, p.codigo_fabricante, p.marca,
                   NULLIF(TRIM(COALESCE(mv.nome,'')||' · '||COALESCE(md.nome,'')), '·') marca_modelo
            FROM itens_os_produtos i JOIN ordens_servico os ON os.id=i.ordem_servico_id
            LEFT JOIN produtos p ON p.id=i.produto_id
            LEFT JOIN veiculos v ON v.id=os.veiculo_id
            LEFT JOIN marcas_veiculos mv ON mv.id=v.marca_id
            LEFT JOIN modelos_veiculos md ON md.id=v.modelo_id
            WHERE os.empresa_id=? AND (?='' OR LOWER(COALESCE(i.descricao,p.nome,'')) LIKE LOWER('%'||?||'%') OR os.numero_os LIKE '%'||?||'%')
            ORDER BY os.data_abertura DESC, i.id DESC LIMIT 500
            """,(rs,n)->{Map<String,Object> m=new LinkedHashMap<>();m.put("id",rs.getLong("id"));m.put("produtoId",rs.getObject("produto_id"));m.put("ordemServicoId",rs.getLong("ordem_servico_id"));m.put("numeroOs",rs.getString("numero_os"));m.put("nome",rs.getString("descricao"));m.put("codigoInterno",rs.getString("codigo_interno"));m.put("codigoBarras","SEM GTIN");m.put("codigoFabricante",rs.getString("codigo_fabricante"));m.put("fabricante",rs.getString("marca"));m.put("marcaModelo",rs.getString("marca_modelo"));m.put("tipo","PECA");return m;},empresaId,termo,termo,termo);
    }

    @GetMapping("/{id}")
    public Map<String,Object> obter(@PathVariable Long id, @RequestParam Long empresaId) {
        Map<String,Object> c=jdbc.query("SELECT c.*,f.nome_completo funcionario,COALESCE(e.nome_fantasia,e.razao_social,'') empresa FROM cotacoes c JOIN funcionarios f ON f.id=c.funcionario_id JOIN empresa e ON e.id=c.empresa_id WHERE c.id=? AND c.empresa_id=?", rs->{ if(!rs.next()) return null; Map<String,Object> m=new LinkedHashMap<>(); m.put("id",rs.getLong("id"));m.put("empresaId",rs.getLong("empresa_id"));m.put("funcionarioId",rs.getLong("funcionario_id"));m.put("funcionario",rs.getString("funcionario"));m.put("empresa",rs.getString("empresa"));m.put("dataCriacao",rs.getDate("data_criacao").toLocalDate());m.put("vincularMarcaModelo",rs.getBoolean("vincular_marca_modelo"));m.put("situacao",rs.getString("situacao"));m.put("codigo","Cotação: "+id);return m;},id,empresaId);
        if(c==null) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Cotação não encontrada");
        c.put("itens",jdbc.query("SELECT * FROM itens_cotacao WHERE cotacao_id=? ORDER BY ordem,id",(rs,n)->{Map<String,Object> i=new LinkedHashMap<>();i.put("id",rs.getLong("id"));i.put("produtoId",rs.getObject("produto_id"));i.put("ordemServicoId",rs.getObject("ordem_servico_id"));i.put("numeroOs",rs.getString("numero_os"));i.put("tipo",rs.getString("tipo_item"));i.put("descricao",rs.getString("descricao"));i.put("codigoInterno",rs.getString("codigo_interno"));i.put("fabricante",rs.getString("fabricante"));i.put("marcaModelo",rs.getString("marca_modelo"));i.put("quantidade",rs.getBigDecimal("quantidade"));i.put("fornecedores",jdbc.query("SELECT f.id,f.nome_fantasia nome FROM cotacao_item_fornecedores cf JOIN fornecedores f ON f.id=cf.fornecedor_id WHERE cf.item_cotacao_id=? ORDER BY f.nome_fantasia",(fr,fn)->Map.of("id",fr.getLong("id"),"nome",fr.getString("nome")),rs.getLong("id")));return i;},id));
        return c;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_cotacao_adicionar_cotacao')")
    public Map<String,Object> criar(@Valid @RequestBody CotacaoRequest req) {
        validarFuncionario(req.empresaId(),req.funcionarioId());
        Long id=jdbc.queryForObject("INSERT INTO cotacoes(empresa_id,funcionario_id,data_criacao,vincular_marca_modelo) VALUES(?,?,?,?) RETURNING id",Long.class,req.empresaId(),req.funcionarioId(),req.dataCriacao(),req.vincularMarcaModelo());
        salvarItens(id,req.itens(),false); return obter(id,req.empresaId());
    }

    @PutMapping("/{id}")
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_cotacao_editar_cotacao')")
    public Map<String,Object> atualizar(@PathVariable Long id,@Valid @RequestBody CotacaoRequest req) {
        validarFuncionario(req.empresaId(),req.funcionarioId());
        int n=jdbc.update("UPDATE cotacoes SET funcionario_id=?,data_criacao=?,vincular_marca_modelo=?,atualizado_em=CURRENT_TIMESTAMP WHERE id=? AND empresa_id=?",req.funcionarioId(),req.dataCriacao(),req.vincularMarcaModelo(),id,req.empresaId());
        if(n==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Cotação não encontrada");
        salvarItens(id,req.itens(),true); return obter(id,req.empresaId());
    }

    @DeleteMapping("/{id}")
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_cotacao_excluir_cotacao')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remover(@PathVariable Long id,@RequestParam Long empresaId) { if(jdbc.update("DELETE FROM cotacoes WHERE id=? AND empresa_id=?",id,empresaId)==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Cotação não encontrada"); }

    @PostMapping("/{id}/itens/{itemId}/fornecedores")
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_cotacao_editar_cotacao')")
    public Map<String,Object> vincular(@PathVariable Long id,@PathVariable Long itemId,@RequestParam Long empresaId,@Valid @RequestBody FornecedorRequest req) {
        validarCotacaoItem(id,itemId,empresaId);
        for(Long fornecedorId:new LinkedHashSet<>(req.fornecedorIds())) {
            Integer existe=jdbc.queryForObject("SELECT COUNT(*) FROM fornecedores WHERE id=? AND empresa_id=? AND ativo=true",Integer.class,fornecedorId,empresaId);
            if(existe==null||existe==0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Fornecedor inválido para esta empresa: "+fornecedorId);
            jdbc.update("INSERT INTO cotacao_item_fornecedores(item_cotacao_id,fornecedor_id) VALUES(?,?) ON CONFLICT DO NOTHING",itemId,fornecedorId);
        }
        return obter(id,empresaId);
    }

    @DeleteMapping("/{id}/itens/{itemId}/fornecedores/{fornecedorId}")
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_cotacao_editar_cotacao')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desvincular(@PathVariable Long id,@PathVariable Long itemId,@PathVariable Long fornecedorId,@RequestParam Long empresaId) { validarCotacaoItem(id,itemId,empresaId); jdbc.update("DELETE FROM cotacao_item_fornecedores WHERE item_cotacao_id=? AND fornecedor_id=?",itemId,fornecedorId); }

    private void validarFuncionario(Long empresaId,Long funcionarioId) { Integer n=jdbc.queryForObject("SELECT COUNT(*) FROM funcionarios WHERE id=? AND empresa_id=? AND (status IS NULL OR status='ATIVO')",Integer.class,funcionarioId,empresaId); if(n==null||n==0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Funcionário não encontrado ou inativo nesta empresa"); }
    private void validarCotacaoItem(Long id,Long itemId,Long empresaId) { Integer n=jdbc.queryForObject("SELECT COUNT(*) FROM cotacoes c JOIN itens_cotacao i ON i.cotacao_id=c.id WHERE c.id=? AND c.empresa_id=? AND i.id=?",Integer.class,id,empresaId,itemId); if(n==null||n==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Item da cotação não encontrado"); }
    private void salvarItens(Long cotacaoId,List<ItemRequest> itens,boolean atualizar) {
        List<ItemRequest> lista=itens==null?List.of():itens;
        Set<Long> existentes=atualizar?new LinkedHashSet<>(jdbc.queryForList("SELECT id FROM itens_cotacao WHERE cotacao_id=?",Long.class,cotacaoId)):new LinkedHashSet<>();
        int ordem=0;
        for(ItemRequest item:lista) {
            if(!Set.of("PECA","INSUMO","SERVICO").contains(item.tipo())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Tipo de item inválido");
            if(item.id()!=null) {
                if(!atualizar||!existentes.remove(item.id())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Item inválido para esta cotação");
                jdbc.update("UPDATE itens_cotacao SET produto_id=?,ordem_servico_id=?,numero_os=?,tipo_item=?,descricao=?,codigo_interno=?,fabricante=?,marca_modelo=?,quantidade=?,ordem=? WHERE id=? AND cotacao_id=?",
                    item.produtoId(),item.ordemServicoId(),item.numeroOs(),item.tipo(),item.descricao().trim(),item.codigoInterno(),item.fabricante(),item.marcaModelo(),item.quantidade(),ordem++,item.id(),cotacaoId);
            } else {
                jdbc.update("INSERT INTO itens_cotacao(cotacao_id,produto_id,ordem_servico_id,numero_os,tipo_item,descricao,codigo_interno,fabricante,marca_modelo,quantidade,ordem) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                    cotacaoId,item.produtoId(),item.ordemServicoId(),item.numeroOs(),item.tipo(),item.descricao().trim(),item.codigoInterno(),item.fabricante(),item.marcaModelo(),item.quantidade(),ordem++);
            }
        }
        for(Long itemId:existentes) jdbc.update("DELETE FROM itens_cotacao WHERE id=? AND cotacao_id=?",itemId,cotacaoId);
    }
}
