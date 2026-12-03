package com.neritech.saas.estoque.service;

import com.neritech.saas.common.tenancy.TenantContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Service
public class EntregaMateriaisService {
    private final JdbcTemplate jdbc;

    public EntregaMateriaisService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private Long empresa() {
        Long empresa = TenantContext.getCurrentTenant();
        if (empresa == null) throw new IllegalStateException("Empresa autenticada ausente.");
        return empresa;
    }

    private Long usuario(UserDetails principal) {
        if (principal == null) return null;
        return jdbc.query("select id from usuarios where empresa_id=? and (lower(email)=lower(?) or lower(login)=lower(?)) limit 1",
                rs -> rs.next() ? rs.getLong(1) : null, empresa(), principal.getUsername(), principal.getUsername());
    }

    public List<Map<String,Object>> listar(String busca) {
        String filtro = busca == null ? "" : busca.trim();
        return jdbc.queryForList("""
            select e.id, e.tipo, e.data_operacao as data, coalesce(emp.nome_fantasia,emp.razao_social,'Empresa') as empresa,
                   coalesce(u.nome_completo,e.entregue_por) as "geradoPor", e.recebido_por as "recebidoPor",
                   count(i.id) as "quantidadeItens", coalesce(sum(i.quantidade),0) as "quantidadeTotal"
              from entregas_materiais e join empresa emp on emp.id=e.empresa_id left join usuarios u on u.id=e.criado_por
              left join itens_entregas_materiais i on i.entrega_id=e.id
             where e.empresa_id=? and (?='' or cast(e.id as text) ilike '%'||?||'%' or e.tipo ilike '%'||?||'%' or e.entregue_por ilike '%'||?||'%' or e.recebido_por ilike '%'||?||'%')
             group by e.id, emp.nome_fantasia, emp.razao_social, u.nome_completo order by e.data_operacao desc, e.id desc
            """, empresa(), filtro, filtro, filtro, filtro, filtro);
    }

    public Map<String,Object> empresaAtual() {
        return jdbc.queryForMap("select id,coalesce(nome_fantasia,razao_social,'Empresa') as nome from empresa where id=?", empresa());
    }

    public Map<String,Object> opcoes() {
        Long empresaId = empresa();
        Map<String,Object> dadosEmpresa = jdbc.queryForMap(
                "select coalesce(nome_fantasia,razao_social,'Empresa') as nome, coalesce(cnpj,'') as cnpj from empresa where id=?",
                empresaId);
        List<Map<String,Object>> colaboradores = jdbc.queryForList(
                "select id, nome_completo as nome from usuarios where empresa_id=? and ativo=true and bloqueado=false order by nome_completo",
                empresaId);
        return Map.of("empresa", dadosEmpresa, "colaboradores", colaboradores);
    }

    public List<Map<String,Object>> ordens(String busca) {
        String q = busca == null ? "" : busca.trim();
        return jdbc.queryForList("""
            select distinct os.id, os.numero_os as "numeroOs",
                   coalesce(c.nome_completo,c.razao_social,c.nome_fantasia,'Cliente') as cliente,
                   coalesce(v.placa,'') as placa, os.tipo_os as situacao, coalesce(s.nome,'') as status,
                   coalesce(f.nome_completo,'') as estimador
              from ordens_servico os left join cliente c on c.id=os.cliente_id and c.empresa_id=os.empresa_id
              left join veiculos v on v.id=os.veiculo_id and v.empresa_id=os.empresa_id left join status_os s on s.id=os.status_id
              left join funcionarios f on f.id=os.consultor_responsavel_id and f.empresa_id=os.empresa_id
              join itens_os_produtos io on io.ordem_servico_id=os.id
             where os.empresa_id=? and io.produto_id is not null and (?='' or os.numero_os ilike '%'||?||'%' or c.nome_completo ilike '%'||?||'%')
             order by os.numero_os desc limit 100
            """, empresa(), q, q, q);
    }

    public List<Map<String,Object>> catalogo(String tipo, Long ordemId, String busca) {
        String q = busca == null ? "" : busca.trim();
        if (ordemId != null) return jdbc.queryForList("""
            select io.id as "itemOsId", io.produto_id as "produtoId", os.id as "ordemServicoId", os.numero_os as "numeroOs",
                   p.nome as descricao, p.marca as fabricante, p.codigo_barras as "codigoBarras", p.codigo_interno as "codigoInterno",
                   p.codigo_fabricante as "codigoFabricante", coalesce(cat.nome,'') as grupo, case when p.ativo then 'Ativo' else 'Inativo' end as status, coalesce(v.placa,'') as placa,
                   io.quantidade as "quantidadeSolicitada", saldo_os.quantidade_entregue as "quantidadeEntregue",
                   greatest(io.quantidade-saldo_os.quantidade_entregue,0) as "quantidadePendente", coalesce(es.quantidade_atual,0) as "quantidadeDisponivel",
                   coalesce(p.preco_custo,0) as "valorUnitario", coalesce(p.tipo_produto,'PECA') as "tipoProduto"
              from itens_os_produtos io join ordens_servico os on os.id=io.ordem_servico_id
              join produtos p on p.id=io.produto_id left join categorias_produtos cat on cat.id=p.categoria_id and cat.empresa_id=p.empresa_id left join veiculos v on v.id=os.veiculo_id and v.empresa_id=os.empresa_id
              left join estoques es on es.empresa_id=os.empresa_id and es.produto_id=p.id
              left join lateral (
                  select coalesce(sum(case when cab.tipo='ENTREGA' then im.quantidade else -im.quantidade end),0) as quantidade_entregue
                    from itens_entregas_materiais im join entregas_materiais cab on cab.id=im.entrega_id
                   where cab.empresa_id=os.empresa_id and im.item_os_produto_id=io.id
              ) saldo_os on true
             where os.empresa_id=? and os.id=? and p.empresa_id=os.empresa_id and p.ativo=true and p.tipo_produto=?
               and io.quantidade>saldo_os.quantidade_entregue
               and (?='' or p.nome ilike '%'||?||'%' or p.codigo_interno ilike '%'||?||'%')
             order by io.id
            """, empresa(), ordemId, tipo, q, q, q);
        return jdbc.queryForList("""
            select p.id as "produtoId", null::bigint as "itemOsId", null::bigint as "ordemServicoId", null::text as "numeroOs",
                   p.nome as descricao, p.marca as fabricante, p.codigo_barras as "codigoBarras", p.codigo_interno as "codigoInterno",
                   p.codigo_fabricante as "codigoFabricante", coalesce(cat.nome,'') as grupo, case when p.ativo then 'Ativo' else 'Inativo' end as status, '' as placa,
                   0::numeric as "quantidadeSolicitada", null::numeric as "quantidadeEntregue", null::numeric as "quantidadePendente",
                   coalesce(es.quantidade_atual,0) as "quantidadeDisponivel",
                   coalesce(p.preco_custo,0) as "valorUnitario", coalesce(p.tipo_produto,'PECA') as "tipoProduto"
              from produtos p left join categorias_produtos cat on cat.id=p.categoria_id and cat.empresa_id=p.empresa_id left join estoques es on es.empresa_id=p.empresa_id and es.produto_id=p.id
             where p.empresa_id=? and p.ativo=true and p.tipo_produto=? and (?='' or p.nome ilike '%'||?||'%' or p.codigo_interno ilike '%'||?||'%')
             order by p.nome limit 200
            """, empresa(), tipo, q, q, q);
    }

    public List<Map<String,Object>> pendentesDevolucao(String busca) {
        String q = busca == null ? "" : busca.trim();
        return jdbc.queryForList("""
            select i.id as "itemOrigemId", e.id as "entregaId", e.data_operacao as "dataEntrega", e.recebido_por as cliente,
                   i.produto_id as "produtoId", i.item_os_produto_id as "itemOsId", i.tipo_produto as "tipoProduto",
                   i.numero_os as "numeroOs", i.descricao, i.codigo_interno as "codigoInterno", i.placa,
                   i.quantidade as "quantidadeEntregue",
                   i.quantidade-coalesce((select sum(r.quantidade) from itens_entregas_materiais r join entregas_materiais d on d.id=r.entrega_id
                       where d.tipo='DEVOLUCAO' and d.empresa_id=e.empresa_id and r.item_entrega_origem_id=i.id),0) as "quantidadePendente",
                   i.valor_unitario as "valorUnitario"
              from itens_entregas_materiais i join entregas_materiais e on e.id=i.entrega_id
             where e.empresa_id=? and e.tipo='ENTREGA'
               and i.quantidade>coalesce((select sum(r.quantidade) from itens_entregas_materiais r join entregas_materiais d on d.id=r.entrega_id
                   where d.tipo='DEVOLUCAO' and d.empresa_id=e.empresa_id and r.item_entrega_origem_id=i.id),0)
               and (?='' or i.descricao ilike '%'||?||'%' or i.codigo_interno ilike '%'||?||'%' or i.numero_os ilike '%'||?||'%')
             order by e.data_operacao desc, i.id desc
            """, empresa(), q, q, q, q);
    }

    public Map<String,Object> obter(Long id) {
        Map<String,Object> cab = jdbc.queryForMap("select id,tipo,data_operacao as data,entregue_por as \"entreguePor\",recebido_por as \"recebidoPor\" from entregas_materiais where id=? and empresa_id=?", id, empresa());
        cab.put("itens", jdbc.queryForList("select i.id,i.produto_id as \"produtoId\",i.item_os_produto_id as \"itemOsId\",i.item_entrega_origem_id as \"itemOrigemId\",i.tipo_produto as \"tipoProduto\",i.numero_os as \"numeroOs\",i.descricao,i.codigo_interno as \"codigoInterno\",i.placa,i.quantidade_solicitada as \"quantidadeSolicitada\",i.quantidade,i.valor_unitario as \"valorUnitario\" from itens_entregas_materiais i join entregas_materiais e on e.id=i.entrega_id where i.entrega_id=? and e.empresa_id=? order by i.id", id, empresa()));
        return cab;
    }

    @Transactional
    public Map<String,Object> criar(Map<String,Object> body, UserDetails principal) {
        String tipo = String.valueOf(body.getOrDefault("tipo", "ENTREGA"));
        if (!tipo.equals("ENTREGA") && !tipo.equals("DEVOLUCAO")) throw new IllegalArgumentException("Tipo de operação inválido.");
        String entreguePor = texto(body.get("entreguePor"), "Informe quem entregou/devolveu.");
        String recebidoPor = texto(body.get("recebidoPor"), "Informe quem recebeu.");
        LocalDate data = body.get("data") == null ? LocalDate.now() : LocalDate.parse(String.valueOf(body.get("data")));
        if (data.isAfter(LocalDate.now())) throw new IllegalArgumentException("A data da operação não pode ser futura.");
        Object raw = body.get("itens");
        if (!(raw instanceof List<?> itens) || itens.isEmpty()) throw new IllegalArgumentException("Adicione ao menos um material.");
        Long empresaId = empresa(); Long usuarioId = usuario(principal);
        if (usuarioId == null) throw new IllegalStateException("Não foi possível identificar o usuário autenticado para auditoria.");
        Long headerId = jdbc.queryForObject("""
                insert into entregas_materiais (empresa_id,tipo,data_operacao,entregue_por,recebido_por,criado_por)
                values (?,?,?,?,?,?) returning id
                """, Long.class, empresaId, tipo, data, entreguePor, recebidoPor, usuarioId);
        for (Object rawItem : itens) {
            if (!(rawItem instanceof Map<?,?> item)) throw new IllegalArgumentException("Item inválido.");
            Long productId = number(item.get("produtoId")); BigDecimal quantidade = decimal(item.get("quantidade"));
            if (quantidade.signum() <= 0) throw new IllegalArgumentException("A quantidade deve ser maior que zero.");
            if (quantidade.stripTrailingZeros().scale() > 2)
                throw new IllegalArgumentException("A quantidade aceita no máximo duas casas decimais.");
            if (quantidade.compareTo(new BigDecimal("99999999.99")) > 0)
                throw new IllegalArgumentException("A quantidade excede o limite permitido.");
            if (tipo.equals("ENTREGA")) incluirEntrega(headerId, empresaId, usuarioId, productId, quantidade, item);
            else incluirDevolucao(headerId, empresaId, usuarioId, quantidade, item);
        }
        return obter(headerId);
    }

    private void incluirEntrega(Long header, Long empresa, Long usuario, Long produto, BigDecimal qtd, Map<?,?> item) {
        Map<String,Object> p = jdbc.queryForMap("select id,nome,codigo_interno,tipo_produto,preco_custo from produtos where id=? and empresa_id=? and ativo=true", produto, empresa);
        Long osItem = number(item.get("itemOsId")); Long osId = number(item.get("ordemServicoId"));
        String numeroOs = item.get("numeroOs") == null ? null : String.valueOf(item.get("numeroOs"));
        String placa = item.get("placa") == null ? null : String.valueOf(item.get("placa"));
        BigDecimal quantidadeSolicitada = null;
        if (osItem != null) {
            Map<String,Object> os = jdbc.queryForMap("select io.id,io.produto_id,io.quantidade,os.id as osid,os.numero_os,coalesce(v.placa,'') as placa from itens_os_produtos io join ordens_servico os on os.id=io.ordem_servico_id left join veiculos v on v.id=os.veiculo_id and v.empresa_id=os.empresa_id where io.id=? and io.produto_id=? and os.empresa_id=?", osItem, produto, empresa);
            osId=((Number)os.get("osid")).longValue(); numeroOs=String.valueOf(os.get("numero_os"));placa=String.valueOf(os.get("placa"));
            BigDecimal solicitada=(BigDecimal)os.get("quantidade"); quantidadeSolicitada=solicitada;
        } else if (osId != null) throw new IllegalArgumentException("Item da O.S. inválido.");
        else if (!"INSUMO".equals(String.valueOf(p.get("tipo_produto"))))
            throw new IllegalArgumentException("Somente insumos podem ser entregues sem vínculo à O.S.");
        BigDecimal saldo=jdbc.query("select quantidade_atual from estoques where empresa_id=? and produto_id=? for update",rs->rs.next()?rs.getBigDecimal(1):BigDecimal.ZERO,empresa,produto);
        if(saldo.compareTo(qtd)<0)throw new IllegalArgumentException("Estoque insuficiente para " + p.get("nome") + ". Disponível: " + saldo + ".");
        if (osItem != null) {
            // Lock do saldo é obtido antes do cálculo do líquido, serializando entregas
            // concorrentes do mesmo produto e impedindo excesso na linha da O.S.
            BigDecimal entregueLiquido=jdbc.query("""
                select coalesce(sum(case when cab.tipo='ENTREGA' then i.quantidade else -i.quantidade end),0)
                  from itens_entregas_materiais i join entregas_materiais cab on cab.id=i.entrega_id
                 where cab.empresa_id=? and i.item_os_produto_id=?
                """,rs->rs.next()?rs.getBigDecimal(1):BigDecimal.ZERO,empresa,osItem);
            if(qtd.add(entregueLiquido).compareTo(quantidadeSolicitada)>0)throw new IllegalArgumentException("A quantidade informada excede o saldo solicitado na O.S. " + numeroOs + ". Saldo: " + quantidadeSolicitada.subtract(entregueLiquido) + ".");
        }
        jdbc.update("update estoques set quantidade_atual=quantidade_atual-?,data_atualizacao=current_timestamp where empresa_id=? and produto_id=?",qtd,empresa,produto);
        BigDecimal custo=decimal(p.get("preco_custo"));
        registrarMovimento(empresa,produto,"SAIDA",qtd,custo,usuario,osId,header);
        salvarItem(header,produto,osItem,osId,null,String.valueOf(p.get("tipo_produto")),numeroOs,String.valueOf(p.get("nome")),String.valueOf(p.get("codigo_interno")),placa,quantidadeSolicitada,qtd,custo);
    }

    private void incluirDevolucao(Long header, Long empresa, Long usuario, BigDecimal qtd, Map<?,?> item) {
        Long source=number(item.get("itemOrigemId")); if(source==null)throw new IllegalArgumentException("Selecione o material entregue que será devolvido.");
        Map<String,Object> origin=jdbc.queryForMap("""
            select i.*,e.empresa_id,e.tipo from itens_entregas_materiais i join entregas_materiais e on e.id=i.entrega_id
             where i.id=? and e.empresa_id=? and e.tipo='ENTREGA' for update of i
            """,source,empresa);
        BigDecimal retornada=jdbc.query("select coalesce(sum(r.quantidade),0) from itens_entregas_materiais r join entregas_materiais d on d.id=r.entrega_id where d.empresa_id=? and d.tipo='DEVOLUCAO' and r.item_entrega_origem_id=?",rs->rs.next()?rs.getBigDecimal(1):BigDecimal.ZERO,empresa,source);
        BigDecimal pendente=((BigDecimal)origin.get("quantidade")).subtract(retornada);
        if(qtd.compareTo(pendente)>0)throw new IllegalArgumentException("A quantidade devolvida excede o saldo pendente de " + pendente + ".");
        Long produto=((Number)origin.get("produto_id")).longValue();
        Long osId=number(origin.get("ordem_servico_id"));
        registrarEntradaDevolucao(empresa,produto,qtd,usuario,osId,header);
        salvarItem(header,produto,number(origin.get("item_os_produto_id")),osId,source,String.valueOf(origin.get("tipo_produto")),(String)origin.get("numero_os"),(String)origin.get("descricao"),(String)origin.get("codigo_interno"),(String)origin.get("placa"),(BigDecimal)origin.get("quantidade_solicitada"),qtd,(BigDecimal)origin.get("valor_unitario"));
    }

    private void registrarEntradaDevolucao(Long empresa,Long produto,BigDecimal qtd,Long usuario,Long osId,Long header) {
        BigDecimal saldo=jdbc.query("select quantidade_atual from estoques where empresa_id=? and produto_id=? for update",rs->rs.next()?rs.getBigDecimal(1):null,empresa,produto);
        if(saldo==null) jdbc.update("insert into estoques (empresa_id,produto_id,quantidade_atual,status) values (?,?,?,'ATIVO')",empresa,produto,qtd);
        else jdbc.update("update estoques set quantidade_atual=quantidade_atual+?,data_atualizacao=current_timestamp where empresa_id=? and produto_id=?",qtd,empresa,produto);
        BigDecimal custo=jdbc.query("select preco_custo from produtos where id=? and empresa_id=?",rs->rs.next()?rs.getBigDecimal(1):BigDecimal.ZERO,produto,empresa);
        registrarMovimento(empresa,produto,"DEVOLUCAO",qtd,custo,usuario,osId,header);
    }

    private void registrarMovimento(Long empresa,Long produto,String tipo,BigDecimal qtd,BigDecimal valor,Long usuario,Long osId,Long header) {
        // Lock and persist a complete stock ledger record in the same transaction as the document.
        BigDecimal saldo=jdbc.query("select quantidade_atual from estoques where empresa_id=? and produto_id=?",rs->rs.next()?rs.getBigDecimal(1):BigDecimal.ZERO,empresa,produto);
        jdbc.update("insert into movimentacoes_estoque (empresa_id,produto_id,tipo_movimentacao,subtipo_movimentacao,quantidade,quantidade_anterior,quantidade_atual,valor_unitario,valor_total,documento_tipo,documento_numero,documento_id,motivo,usuario_responsavel,data_movimentacao,ordem_servico_id) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,current_timestamp,?)",
                empresa,produto,tipo,tipo.equals("SAIDA")?"ENTREGA_MATERIAL":"DEVOLUCAO_MATERIAL",qtd,tipo.equals("SAIDA")?saldo.add(qtd):saldo.subtract(qtd),saldo,valor,valor.multiply(qtd),"ENTREGA_MATERIAL",String.valueOf(header),header,"Movimentação automática da entrega/devolução de materiais",usuario,osId);
    }

    private void salvarItem(Long header,Long produto,Long osItem,Long ordemId,Long origem,String tipoProduto,String numeroOs,String descricao,String codigo,String placa,BigDecimal solicitada,BigDecimal qtd,BigDecimal valor) {
        jdbc.update("insert into itens_entregas_materiais (entrega_id,produto_id,item_os_produto_id,ordem_servico_id,item_entrega_origem_id,tipo_produto,numero_os,descricao,codigo_interno,placa,quantidade_solicitada,quantidade,valor_unitario) values (?,?,?,?,?,?,?,?,?,?,?,?,?)",header,produto,osItem,ordemId,origem,tipoProduto,numeroOs,descricao,codigo,placa,solicitada,qtd,valor==null?BigDecimal.ZERO:valor);
    }

    private String texto(Object value,String erro){String s=value==null?"":String.valueOf(value).trim();if(s.isEmpty())throw new IllegalArgumentException(erro);if(s.length()>160)throw new IllegalArgumentException("O nome do responsável deve ter no máximo 160 caracteres.");return s;}
    private Long number(Object value){if(value==null||String.valueOf(value).isBlank())return null;return value instanceof Number n?n.longValue():Long.valueOf(String.valueOf(value));}
    private BigDecimal decimal(Object value){return value==null?BigDecimal.ZERO:value instanceof BigDecimal b?b:new BigDecimal(String.valueOf(value));}
}
