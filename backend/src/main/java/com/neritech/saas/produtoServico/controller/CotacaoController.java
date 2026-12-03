package com.neritech.saas.produtoServico.controller;

import com.neritech.saas.common.tenancy.TenantAccess;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Digits;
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
public class CotacaoController {
    private static final String LEITURA_COTACAO = "hasRole('ADMIN') or hasAuthority('perm_cotacao_visualizar_cotacoes') or hasAuthority('perm_cotacao_cotacoes') or hasAuthority('perm_cotacao_adicionar_cotacao') or hasAuthority('perm_cotacao_editar_cotacao')";
    private final JdbcTemplate jdbc;
    public CotacaoController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record ItemRequest(Long id, Long produtoId, Long ordemServicoId, String numeroOs, @NotBlank String tipo,
                              @NotBlank String descricao, String codigoInterno, String fabricante,
                              String marcaModelo, @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal quantidade) {}
    public record CotacaoRequest(@NotNull Long empresaId, @NotNull Long funcionarioId,
                                 @NotNull LocalDate dataCriacao, boolean vincularMarcaModelo,
                                 List<@Valid ItemRequest> itens) {}
    public record FornecedorRequest(@NotNull List<Long> fornecedorIds) {}

    @GetMapping
    @PreAuthorize(LEITURA_COTACAO)
    public List<Map<String,Object>> listar(@RequestParam Long empresaId, @RequestParam(required=false) String search) {
        empresaId = TenantAccess.require(empresaId);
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
    @PreAuthorize(LEITURA_COTACAO)
    public Map<String,Object> empresa(@RequestParam Long empresaId) {
        empresaId = TenantAccess.require(empresaId);
        return jdbc.query("SELECT id,COALESCE(nome_fantasia,razao_social,'') nome FROM empresa WHERE id=?",rs->{if(!rs.next())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Empresa não encontrada");return Map.of("id",rs.getLong("id"),"nome",rs.getString("nome"));},empresaId);
    }

    @GetMapping("/opcoes/funcionarios")
    @PreAuthorize(LEITURA_COTACAO)
    public List<Map<String,Object>> funcionarios(@RequestParam Long empresaId) {
        empresaId = TenantAccess.require(empresaId);
        return jdbc.query("SELECT id,nome_completo nome FROM funcionarios WHERE empresa_id=? AND (status IS NULL OR status='ATIVO') ORDER BY nome_completo", (rs,n)->Map.of("id",rs.getLong("id"),"nome",rs.getString("nome")), empresaId);
    }

    @GetMapping("/opcoes/fornecedores")
    @PreAuthorize(LEITURA_COTACAO)
    public List<Map<String,Object>> fornecedores(@RequestParam Long empresaId, @RequestParam(required=false) String search) {
        empresaId = TenantAccess.require(empresaId);
        String termo=search==null?"":search.trim();
        return jdbc.query("SELECT id,COALESCE(NULLIF(TRIM(nome_fantasia),''),razao_social,'Fornecedor') nome FROM fornecedores WHERE empresa_id=? AND ativo=true AND (?='' OR LOWER(COALESCE(nome_fantasia,razao_social,'')) LIKE LOWER('%'||?||'%')) ORDER BY nome LIMIT 500",
            (rs,n)->Map.of("id",rs.getLong("id"),"nome",rs.getString("nome")),empresaId,termo,termo);
    }

    @GetMapping("/opcoes-os")
    @PreAuthorize(LEITURA_COTACAO)
    public List<Map<String,Object>> opcoesOs(@RequestParam Long empresaId,@RequestParam(required=false) String search) {
        empresaId = TenantAccess.require(empresaId);
        String termo=search==null?"":search.trim();
        return jdbc.query("""
            SELECT i.id, i.produto_id, i.ordem_servico_id, os.numero_os,
                   COALESCE(i.descricao,p.nome,'Item da ordem de serviço') descricao,
                   p.codigo_interno, p.codigo_fabricante, p.marca,
                   NULLIF(TRIM(COALESCE(mv.nome,'')||' · '||COALESCE(md.nome,'')), '·') marca_modelo
            FROM itens_os_produtos i JOIN ordens_servico os ON os.id=i.ordem_servico_id
            LEFT JOIN produtos p ON p.id=i.produto_id AND p.empresa_id=?
            LEFT JOIN veiculos v ON v.id=os.veiculo_id
            LEFT JOIN marcas_veiculos mv ON mv.id=v.marca_id
            LEFT JOIN modelos_veiculos md ON md.id=v.modelo_id
            WHERE os.empresa_id=? AND (?='' OR LOWER(COALESCE(i.descricao,p.nome,'')) LIKE LOWER('%'||?||'%') OR os.numero_os LIKE '%'||?||'%')
            ORDER BY os.data_abertura DESC, i.id DESC LIMIT 500
            """,(rs,n)->{Map<String,Object> m=new LinkedHashMap<>();m.put("id",rs.getLong("id"));m.put("produtoId",rs.getObject("produto_id"));m.put("ordemServicoId",rs.getLong("ordem_servico_id"));m.put("numeroOs",rs.getString("numero_os"));m.put("nome",rs.getString("descricao"));m.put("codigoInterno",rs.getString("codigo_interno"));m.put("codigoBarras","SEM GTIN");m.put("codigoFabricante",rs.getString("codigo_fabricante"));m.put("fabricante",rs.getString("marca"));m.put("marcaModelo",rs.getString("marca_modelo"));m.put("tipo","PECA");return m;},empresaId,empresaId,termo,termo,termo);
    }

    @GetMapping("/{id}")
    @PreAuthorize(LEITURA_COTACAO)
    public Map<String,Object> obter(@PathVariable Long id, @RequestParam Long empresaId) {
        Long tenantId = TenantAccess.require(empresaId);
        Map<String,Object> c=jdbc.query("SELECT c.*,f.nome_completo funcionario,COALESCE(e.nome_fantasia,e.razao_social,'') empresa FROM cotacoes c JOIN funcionarios f ON f.id=c.funcionario_id JOIN empresa e ON e.id=c.empresa_id WHERE c.id=? AND c.empresa_id=?", rs->{ if(!rs.next()) return null; Map<String,Object> m=new LinkedHashMap<>(); m.put("id",rs.getLong("id"));m.put("empresaId",rs.getLong("empresa_id"));m.put("funcionarioId",rs.getLong("funcionario_id"));m.put("funcionario",rs.getString("funcionario"));m.put("empresa",rs.getString("empresa"));m.put("dataCriacao",rs.getDate("data_criacao").toLocalDate());m.put("vincularMarcaModelo",rs.getBoolean("vincular_marca_modelo"));m.put("situacao",rs.getString("situacao"));m.put("codigo","Cotação: "+id);return m;},id,empresaId);
        if(c==null) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Cotação não encontrada");
        c.put("itens",jdbc.query("SELECT * FROM itens_cotacao WHERE cotacao_id=? ORDER BY ordem,id",(rs,n)->{Map<String,Object> i=new LinkedHashMap<>();i.put("id",rs.getLong("id"));i.put("produtoId",rs.getObject("produto_id"));i.put("ordemServicoId",rs.getObject("ordem_servico_id"));i.put("numeroOs",rs.getString("numero_os"));i.put("tipo",rs.getString("tipo_item"));i.put("descricao",rs.getString("descricao"));i.put("codigoInterno",rs.getString("codigo_interno"));i.put("fabricante",rs.getString("fabricante"));i.put("marcaModelo",rs.getString("marca_modelo"));i.put("quantidade",rs.getBigDecimal("quantidade"));i.put("fornecedores",jdbc.query("SELECT f.id,COALESCE(NULLIF(TRIM(f.nome_fantasia),''),f.razao_social,'Fornecedor') nome FROM cotacao_item_fornecedores cf JOIN fornecedores f ON f.id=cf.fornecedor_id AND f.empresa_id=? WHERE cf.item_cotacao_id=? ORDER BY nome",(fr,fn)->Map.of("id",fr.getLong("id"),"nome",fr.getString("nome")),tenantId,rs.getLong("id")));return i;},id));
        return c;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_cotacao_adicionar_cotacao')")
    public Map<String,Object> criar(@Valid @RequestBody CotacaoRequest req) {
        Long empresaId = TenantAccess.require(req.empresaId());
        validarFuncionario(empresaId,req.funcionarioId());
        Long id=jdbc.queryForObject("INSERT INTO cotacoes(empresa_id,funcionario_id,data_criacao,vincular_marca_modelo) VALUES(?,?,?,?) RETURNING id",Long.class,empresaId,req.funcionarioId(),req.dataCriacao(),req.vincularMarcaModelo());
        salvarItens(id,empresaId,req.itens(),false); return obter(id,empresaId);
    }

    @PutMapping("/{id}")
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_cotacao_editar_cotacao')")
    public Map<String,Object> atualizar(@PathVariable Long id,@Valid @RequestBody CotacaoRequest req) {
        Long empresaId = TenantAccess.require(req.empresaId());
        validarConfigurando(id,empresaId);
        validarFuncionario(empresaId,req.funcionarioId());
        int n=jdbc.update("UPDATE cotacoes SET funcionario_id=?,data_criacao=?,vincular_marca_modelo=?,atualizado_em=CURRENT_TIMESTAMP WHERE id=? AND empresa_id=? AND situacao='CONFIGURANDO'",req.funcionarioId(),req.dataCriacao(),req.vincularMarcaModelo(),id,empresaId);
        if(n==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Cotação não encontrada");
        salvarItens(id,empresaId,req.itens(),true); return obter(id,empresaId);
    }

    @DeleteMapping("/{id}")
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_cotacao_excluir_cotacao')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remover(@PathVariable Long id,@RequestParam Long empresaId) {
        empresaId = TenantAccess.require(empresaId);
        int removida=jdbc.update("DELETE FROM cotacoes WHERE id=? AND empresa_id=? AND situacao='CONFIGURANDO'",id,empresaId);
        if(removida==1)return;
        Integer existe=jdbc.queryForObject("SELECT COUNT(*) FROM cotacoes WHERE id=? AND empresa_id=?",Integer.class,id,empresaId);
        if(existe!=null&&existe>0)throw new ResponseStatusException(HttpStatus.CONFLICT,"Somente cotações em configuração podem ser removidas; cotações enviadas, finalizadas ou canceladas preservam o histórico.");
        throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Cotação não encontrada");
    }

    @PostMapping("/{id}/itens/{itemId}/fornecedores")
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_cotacao_editar_cotacao')")
    public Map<String,Object> vincular(@PathVariable Long id,@PathVariable Long itemId,@RequestParam Long empresaId,@Valid @RequestBody FornecedorRequest req) {
        empresaId = TenantAccess.require(empresaId);
        validarConfigurando(id,empresaId);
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
    public void desvincular(@PathVariable Long id,@PathVariable Long itemId,@PathVariable Long fornecedorId,@RequestParam Long empresaId) {
        empresaId = TenantAccess.require(empresaId);
        validarConfigurando(id,empresaId);
        validarCotacaoItem(id,itemId,empresaId);
        jdbc.update("DELETE FROM cotacao_item_fornecedores cf USING fornecedores f WHERE cf.item_cotacao_id=? AND cf.fornecedor_id=? AND f.id=cf.fornecedor_id AND f.empresa_id=?",itemId,fornecedorId,empresaId);
    }

    private void validarFuncionario(Long empresaId,Long funcionarioId) { Integer n=jdbc.queryForObject("SELECT COUNT(*) FROM funcionarios WHERE id=? AND empresa_id=? AND (status IS NULL OR status='ATIVO')",Integer.class,funcionarioId,empresaId); if(n==null||n==0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Funcionário não encontrado ou inativo nesta empresa"); }
    private void validarConfigurando(Long id,Long empresaId) {
        List<String> situacoes=jdbc.query("SELECT situacao FROM cotacoes WHERE id=? AND empresa_id=? FOR UPDATE",
                (rs,n)->rs.getString("situacao"),id,empresaId);
        if(situacoes.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Cotação não encontrada");
        if(!"CONFIGURANDO".equals(situacoes.getFirst()))throw new ResponseStatusException(HttpStatus.CONFLICT,"Somente cotações em configuração podem ser alteradas; o histórico da cotação deve ser preservado.");
    }
    private void validarCotacaoItem(Long id,Long itemId,Long empresaId) { Integer n=jdbc.queryForObject("SELECT COUNT(*) FROM cotacoes c JOIN itens_cotacao i ON i.cotacao_id=c.id WHERE c.id=? AND c.empresa_id=? AND i.id=?",Integer.class,id,empresaId,itemId); if(n==null||n==0) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Item da cotação não encontrado"); }
    private void salvarItens(Long cotacaoId,Long empresaId,List<ItemRequest> itens,boolean atualizar) {
        List<ItemRequest> lista=itens==null?List.of():itens;
        Set<Long> existentes=atualizar?new LinkedHashSet<>(jdbc.queryForList("SELECT id FROM itens_cotacao WHERE cotacao_id=?",Long.class,cotacaoId)):new LinkedHashSet<>();
        int ordem=0;
        for(ItemRequest item:lista) {
            if(!Set.of("PECA","INSUMO","SERVICO").contains(item.tipo())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Tipo de item inválido");
            validarReferenciasItem(empresaId,item);
            if(item.id()!=null) {
                if(!atualizar||!existentes.remove(item.id())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Item inválido para esta cotação");
                jdbc.update("UPDATE itens_cotacao SET produto_id=?,ordem_servico_id=?,numero_os=?,tipo_item=?,descricao=?,codigo_interno=?,fabricante=?,marca_modelo=?,quantidade=?,ordem=? WHERE id=? AND cotacao_id=?",
                    item.produtoId(),item.ordemServicoId(),numeroOs(empresaId,item.ordemServicoId()),item.tipo(),item.descricao().trim(),item.codigoInterno(),item.fabricante(),item.marcaModelo(),item.quantidade(),ordem++,item.id(),cotacaoId);
            } else {
                jdbc.update("INSERT INTO itens_cotacao(cotacao_id,produto_id,ordem_servico_id,numero_os,tipo_item,descricao,codigo_interno,fabricante,marca_modelo,quantidade,ordem) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                    cotacaoId,item.produtoId(),item.ordemServicoId(),numeroOs(empresaId,item.ordemServicoId()),item.tipo(),item.descricao().trim(),item.codigoInterno(),item.fabricante(),item.marcaModelo(),item.quantidade(),ordem++);
            }
        }
        for(Long itemId:existentes) jdbc.update("DELETE FROM itens_cotacao WHERE id=? AND cotacao_id=?",itemId,cotacaoId);
    }

    private void validarReferenciasItem(Long empresaId, ItemRequest item) {
        if(item.produtoId()!=null) {
            String tipoEsperado=item.tipo().equals("INSUMO")?"INSUMO":"PECA";
            if(item.tipo().equals("SERVICO") || jdbc.queryForObject(
                    "SELECT COUNT(*) FROM produtos WHERE id=? AND empresa_id=? AND tipo_produto=?",
                    Integer.class,item.produtoId(),empresaId,tipoEsperado)==0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Produto inválido para esta cotação.");
            }
        }
        if(item.ordemServicoId()!=null) numeroOs(empresaId,item.ordemServicoId());
    }

    private String numeroOs(Long empresaId, Long ordemServicoId) {
        if(ordemServicoId==null)return null;
        List<String> numeros=jdbc.query("SELECT numero_os FROM ordens_servico WHERE id=? AND empresa_id=?",
                (rs,n)->rs.getString("numero_os"),ordemServicoId,empresaId);
        if(numeros.isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Ordem de serviço inválida para esta cotação.");
        return numeros.getFirst();
    }
}
