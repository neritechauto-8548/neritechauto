package com.neritech.saas.ordemservico.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.ordemservico.domain.enums.NivelCombustivel;
import com.neritech.saas.ordemservico.domain.enums.PrioridadeOS;
import com.neritech.saas.ordemservico.domain.enums.TipoOS;
import com.neritech.saas.ordemservico.dto.OrdemServicoRequest;
import com.neritech.saas.produtoServico.repository.ProdutoRepository;
import com.neritech.saas.produtoServico.repository.ServicoRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.Timestamp;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class InspecaoVeiculoService {
    private static final String INSPECAO_SELECT = """
        select i.id, i.empresa_id, i.veiculo_id, v.placa, coalesce(v.tipo_veiculo, '') as tipo_veiculo,
               coalesce(m.nome, '') as modelo, coalesce(c.nome_completo, c.nome_fantasia, c.razao_social, '') as cliente,
               i.checklist_id, i.nome_checklist_snapshot, i.origem, i.status, i.prioridade,
               i.inspetor, i.revisor, i.prazo, i.visibilidade, i.observacoes,
               i.ordem_servico_id, i.data_cadastro, i.data_atualizacao,
               (select count(*) from inspecao_itens it where it.inspecao_id=i.id) as total_itens,
               (select count(*) from inspecao_itens it where it.inspecao_id=i.id and it.resultado='NAO_OK') as achados,
               (select count(*) from inspecao_itens it where it.inspecao_id=i.id and it.servico_id is not null) as total_servicos,
               (select count(*) from inspecao_itens it where it.inspecao_id=i.id and it.produto_id is not null) as total_pecas,
               (select count(*) from inspecao_itens it join inspecao_evidencias ev on ev.inspecao_item_id=it.id where it.inspecao_id=i.id) as evidencias
          from inspecoes_veiculos i
          join veiculos v on v.id=i.veiculo_id
          join cliente c on c.id=v.cliente_id
          left join modelos_veiculos m on m.id=v.modelo_id
        """;

    private final JdbcTemplate jdbc;
    private final OrdemServicoService ordemServicoService;
    private final ProdutoRepository produtoRepository;
    private final ServicoRepository servicoRepository;
    private final String publicClientUrl;

    public InspecaoVeiculoService(JdbcTemplate jdbc,
                                 OrdemServicoService ordemServicoService,
                                 ProdutoRepository produtoRepository,
                                 ServicoRepository servicoRepository,
                                 @Value("${neritech.checklist.public-url:http://localhost:3002/shared-checklist}") String publicClientUrl) {
        this.jdbc = jdbc;
        this.ordemServicoService = ordemServicoService;
        this.produtoRepository = produtoRepository;
        this.servicoRepository = servicoRepository;
        this.publicClientUrl = publicClientUrl.replaceAll("/$", "");
    }

    @Transactional(readOnly = true)
    public List<VeiculoOpcao> veiculos(String busca) {
        Long empresa = TenantAccess.requireCurrent();
        String termo = busca == null ? "" : busca.trim();
        return jdbc.query("""
            select v.id, v.placa, coalesce(m.nome,''), coalesce(v.tipo_veiculo,''),
                   coalesce(c.nome_completo,c.nome_fantasia,c.razao_social,'')
              from veiculos v join cliente c on c.id=v.cliente_id
              left join modelos_veiculos m on m.id=v.modelo_id
             where v.empresa_id=? and (?='' or v.placa ilike ? or coalesce(v.chassi,'') ilike ?
                    or coalesce(m.nome,'') ilike ? or coalesce(c.nome_completo,c.nome_fantasia,c.razao_social,'') ilike ?)
             order by v.placa limit 30
            """, (rs, n) -> new VeiculoOpcao(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5)),
            empresa, termo, "%" + termo + "%", "%" + termo + "%", "%" + termo + "%", "%" + termo + "%");
    }

    @Transactional(readOnly = true)
    public Pagina<InspecaoResumo> listar(String status, String busca, String tipoVeiculo, String origem, String prioridade,
                                        boolean somenteComEvidencia, int pagina, int tamanho) {
        Long empresa = TenantAccess.requireCurrent();
        int page = Math.max(0, pagina);
        int size = Math.min(100, Math.max(1, tamanho));
        StringBuilder where = new StringBuilder(" where i.empresa_id=? ");
        java.util.ArrayList<Object> args = new java.util.ArrayList<>();
        args.add(empresa);
        if (status != null && !status.isBlank() && !"TODAS".equals(status)) {
            where.append(" and i.status=? "); args.add(status);
        }
        if (tipoVeiculo != null && !tipoVeiculo.isBlank()) {
            where.append(" and upper(btrim(coalesce(v.tipo_veiculo, ''))) = upper(?) "); args.add(tipoVeiculo.trim());
        }
        if (origem != null && !origem.isBlank()) { where.append(" and i.origem=? "); args.add(origem); }
        if (prioridade != null && !prioridade.isBlank()) { where.append(" and i.prioridade=? "); args.add(prioridade); }
        if (somenteComEvidencia) { where.append(" and exists (select 1 from inspecao_itens ix join inspecao_evidencias ex on ex.inspecao_item_id=ix.id where ix.inspecao_id=i.id) "); }
        if (busca != null && !busca.isBlank()) {
            where.append(" and (v.placa ilike ? or coalesce(m.nome,'') ilike ? or i.nome_checklist_snapshot ilike ? or cast(i.id as text) ilike ? or coalesce(i.ordem_servico_id::text,'') ilike ?) ");
            String q = "%" + busca.trim() + "%";
            for (int index = 0; index < 5; index++) args.add(q);
        }
        String from = " from inspecoes_veiculos i join veiculos v on v.id=i.veiculo_id join cliente c on c.id=v.cliente_id left join modelos_veiculos m on m.id=v.modelo_id ";
        Long total = jdbc.queryForObject("select count(*)" + from + where, Long.class, args.toArray());
        args.add(size); args.add(page * size);
        List<InspecaoResumo> rows = jdbc.query(INSPECAO_SELECT + where + " order by i.data_atualizacao desc, i.id desc limit ? offset ?", RESUMO, args.toArray());
        long count = total == null ? 0 : total;
        return new Pagina<>(rows, page, size, count, (int) Math.ceil(count / (double) size));
    }

    public InspecaoDetalhe criar(CriarInspecaoRequest request) {
        Long empresa = TenantAccess.requireCurrent();
        if (request == null || request.veiculoId() == null || request.checklistId() == null) {
            throw new IllegalArgumentException("Selecione um veículo e um template.");
        }
        if (request.inspetor() == null || request.inspetor().isBlank()) throw new IllegalArgumentException("O inspetor é obrigatório.");
        exigirVeiculoDaEmpresa(request.veiculoId(), empresa);
        TemplateSnapshot template = jdbc.query("select ds_checklist,versao from checklist where id=? and id_empresa=?",
            rs -> rs.next() ? new TemplateSnapshot(rs.getString(1), rs.getInt(2)) : null, request.checklistId(), empresa);
        if (template == null) throw new IllegalArgumentException("O template não pertence à empresa autenticada.");
        String origem = valor(request.origem(), "VEICULO");
        validarEnum(origem, "CHECK_IN", "OS", "ORCAMENTO", "VEICULO");
        String prioridade = valor(request.prioridade(), "NORMAL");
        validarEnum(prioridade, "NORMAL", "PRIORITARIA", "URGENTE");
        String visibilidade = valor(request.visibilidade(), "INTERNA");
        validarEnum(visibilidade, "INTERNA", "CLIENTE_APOS_REVISAO");
        KeyHolder key = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            PreparedStatement ps = connection.prepareStatement("""
                insert into inspecoes_veiculos(empresa_id,veiculo_id,checklist_id,nome_checklist_snapshot,versao_template,origem,status,prioridade,inspetor,revisor,prazo,visibilidade,observacoes)
                values(?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, new String[] { "id" });
            ps.setLong(1, empresa); ps.setLong(2, request.veiculoId()); ps.setLong(3, request.checklistId());
            ps.setString(4, template.nome()); ps.setInt(5, template.versao()); ps.setString(6, origem);
            ps.setString(7, "PENDENTE"); ps.setString(8, prioridade); ps.setString(9, request.inspetor().trim());
            ps.setString(10, vazioNulo(request.revisor()));
            if (request.prazo() == null) ps.setTimestamp(11, null); else ps.setTimestamp(11, Timestamp.from(request.prazo().toInstant()));
            ps.setString(12, visibilidade); ps.setString(13, request.observacoes());
            return ps;
        }, key);
        long id = key.getKey().longValue();
        jdbc.query("select id,ds_itchecklist,prioridade,produto_id,servico_id from it_checklist where id_check_list=? order by id",
            (rs) -> {
                jdbc.update("insert into inspecao_itens(inspecao_id,item_modelo_id,descricao,prioridade,produto_id,servico_id,ordem) values(?,?,?,?,?,?,?)",
                    id, rs.getLong("id"), rs.getString("ds_itchecklist"), rs.getString("prioridade"),
                    rs.getObject("produto_id"), rs.getObject("servico_id"), rs.getRow());
            }, request.checklistId());
        return obter(id);
    }

    @Transactional(readOnly = true)
    public InspecaoDetalhe obter(Long id) {
        Long empresa = TenantAccess.requireCurrent();
        InspecaoResumo resumo = resumo(id, empresa);
        List<InspecaoItem> itens = jdbc.query("""
            select it.id,it.descricao,it.prioridade,it.resultado,it.observacao,it.produto_id,it.servico_id,
                   it.quantidade_produto,it.valor_produto,it.quantidade_servico,it.valor_servico,it.ordem,
                   (select count(*) from inspecao_evidencias e where e.inspecao_item_id=it.id) as evidencias
              from inspecao_itens it join inspecoes_veiculos i on i.id=it.inspecao_id
             where i.id=? and i.empresa_id=? order by it.ordem,it.id
            """, (rs, n) -> new InspecaoItem(rs.getLong("id"), rs.getString("descricao"), rs.getString("prioridade"), rs.getString("resultado"), rs.getString("observacao"),
                (Long) rs.getObject("produto_id"), (Long) rs.getObject("servico_id"), rs.getBigDecimal("quantidade_produto"), rs.getBigDecimal("valor_produto"),
                rs.getBigDecimal("quantidade_servico"), rs.getBigDecimal("valor_servico"), rs.getInt("ordem"), rs.getInt("evidencias")), id, empresa);
        return new InspecaoDetalhe(resumo, itens);
    }

    public InspecaoItem atualizarItem(Long inspecaoId, Long itemId, AtualizarItemRequest request) {
        Long empresa = TenantAccess.requireCurrent();
        exigirAberta(inspecaoId, empresa);
        if (request == null || request.resultado() == null) throw new IllegalArgumentException("Informe a situação do item.");
        validarEnum(request.resultado(), "PENDENTE", "OK", "NAO_OK");
        int changed = jdbc.update("update inspecao_itens it set resultado=?, observacao=?, data_atualizacao=now(), versao=it.versao+1 from inspecoes_veiculos i where it.id=? and it.inspecao_id=i.id and i.id=? and i.empresa_id=?",
            request.resultado(), request.observacao(), itemId, inspecaoId, empresa);
        if (changed != 1) throw new IllegalArgumentException("Item de inspeção não encontrado.");
        jdbc.update("update inspecoes_veiculos set status='EM_EXECUCAO', data_atualizacao=now(), versao=versao+1 where id=? and empresa_id=?", inspecaoId, empresa);
        return item(inspecaoId, itemId, empresa);
    }

    public InspecaoItem adicionarItem(Long inspecaoId, NovoItemRequest request) {
        Long empresa = TenantAccess.requireCurrent();
        exigirAberta(inspecaoId, empresa);
        if (request == null || request.descricao() == null || request.descricao().trim().isEmpty()) throw new IllegalArgumentException("A descrição do item é obrigatória.");
        String prioridade = valor(request.prioridade(), "ALTA"); validarEnum(prioridade, "ALTA", "MEDIA", "BAIXA");
        validarProdutoServico(empresa, request.produtoId(), request.servicoId());
        Integer ordem = jdbc.queryForObject("select coalesce(max(ordem),0)+1 from inspecao_itens where inspecao_id=?", Integer.class, inspecaoId);
        KeyHolder key = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            PreparedStatement ps = connection.prepareStatement("insert into inspecao_itens(inspecao_id,descricao,prioridade,produto_id,servico_id,ordem) values(?,?,?,?,?,?)", new String[] { "id" });
            ps.setLong(1, inspecaoId); ps.setString(2, request.descricao().trim()); ps.setString(3, prioridade);
            ps.setObject(4, request.produtoId()); ps.setObject(5, request.servicoId()); ps.setInt(6, ordem == null ? 1 : ordem); return ps;
        }, key);
        return item(inspecaoId, key.getKey().longValue(), empresa);
    }

    public void removerItem(Long inspecaoId, Long itemId) {
        Long empresa = TenantAccess.requireCurrent(); exigirAberta(inspecaoId, empresa);
        if (jdbc.update("delete from inspecao_itens it using inspecoes_veiculos i where it.id=? and it.inspecao_id=? and i.id=it.inspecao_id and i.empresa_id=?", itemId, inspecaoId, empresa) != 1)
            throw new IllegalArgumentException("Item de inspeção não encontrado.");
    }

    public Evidencia adicionarEvidencia(Long inspecaoId, Long itemId, MultipartFile arquivo) throws IOException {
        Long empresa = TenantAccess.requireCurrent(); exigirAberta(inspecaoId, empresa);
        if (arquivo == null || arquivo.isEmpty() || arquivo.getSize() > 10_485_760) throw new IllegalArgumentException("O arquivo deve ter até 10 MB.");
        String mime = arquivo.getContentType();
        if (mime == null || !List.of("image/jpeg", "image/png", "image/webp").contains(mime.toLowerCase())) throw new IllegalArgumentException("Envie uma imagem JPG, PNG ou WebP.");
        boolean pertence = Boolean.TRUE.equals(jdbc.queryForObject("select exists(select 1 from inspecao_itens it join inspecoes_veiculos i on i.id=it.inspecao_id where it.id=? and i.id=? and i.empresa_id=?)", Boolean.class, itemId, inspecaoId, empresa));
        if (!pertence) throw new IllegalArgumentException("Item de inspeção não encontrado.");
        KeyHolder key = new GeneratedKeyHolder(); byte[] bytes = arquivo.getBytes();
        jdbc.update(connection -> { PreparedStatement ps = connection.prepareStatement("insert into inspecao_evidencias(inspecao_item_id,nome_arquivo,tipo_conteudo,tamanho_bytes,conteudo) values(?,?,?,?,?)", new String[] { "id" });
            String original = arquivo.getOriginalFilename() == null ? "evidencia" : arquivo.getOriginalFilename();
            String nomeSeguro = original.replaceAll("[^\\p{L}\\p{N}._-]", "_");
            ps.setLong(1,itemId); ps.setString(2, nomeSeguro.substring(0, Math.min(200, nomeSeguro.length())));
            ps.setString(3,mime); ps.setLong(4,bytes.length); ps.setBytes(5,bytes); return ps; }, key);
        return new Evidencia(key.getKey().longValue(), arquivo.getOriginalFilename(), mime, bytes.length);
    }

    public byte[] conteudoEvidencia(Long evidenciaId) {
        Long empresa = TenantAccess.requireCurrent();
        try { return jdbc.queryForObject("select e.conteudo from inspecao_evidencias e join inspecao_itens it on it.id=e.inspecao_item_id join inspecoes_veiculos i on i.id=it.inspecao_id where e.id=? and i.empresa_id=?", byte[].class, evidenciaId, empresa); }
        catch (EmptyResultDataAccessException ex) { throw new IllegalArgumentException("Evidência não encontrada."); }
    }

    public Compartilhamento compartilhar(Long id) {
        Long empresa = TenantAccess.requireCurrent();
        exigirInspecao(id, empresa);
        UUID token = UUID.randomUUID(); OffsetDateTime expira = OffsetDateTime.now().plusHours(24);
        jdbc.update("update inspecoes_veiculos set token_compartilhamento=?, token_expira_em=?, data_atualizacao=now(), versao=versao+1 where id=? and empresa_id=?", token, Timestamp.from(expira.toInstant()), id, empresa);
        return new Compartilhamento(token.toString(), publicClientUrl + "/" + token, expira);
    }

    @Transactional(readOnly = true)
    public PublicoInspecao publico(String token) {
        UUID valor;
        try { valor = UUID.fromString(token); } catch (RuntimeException ex) { throw new IllegalArgumentException("Link de inspeção inválido."); }
        InspecaoResumo resumo = jdbc.query(INSPECAO_SELECT + " where i.token_compartilhamento=? and i.token_expira_em>now()", RESUMO, valor)
            .stream().findFirst().orElseThrow(() -> new IllegalArgumentException("Link expirado ou indisponível."));
        List<InspecaoItem> itens = jdbc.query("select it.id,it.descricao,it.prioridade,it.resultado,it.observacao,it.produto_id,it.servico_id,it.quantidade_produto,it.valor_produto,it.quantidade_servico,it.valor_servico,it.ordem,(select count(*) from inspecao_evidencias e where e.inspecao_item_id=it.id) evidencias from inspecao_itens it join inspecoes_veiculos i on i.id=it.inspecao_id where i.id=? order by it.ordem", ITEM, resumo.id());
        boolean mostrarValores = Boolean.TRUE.equals(jdbc.queryForObject("select c.exibir_valores_compartilhamento from inspecoes_veiculos i join checklist c on c.id=i.checklist_id where i.id=?", Boolean.class, resumo.id()));
        String empresaNome = jdbc.queryForObject("select coalesce(nullif(e.nome_fantasia,''),e.razao_social) from inspecoes_veiculos i join empresa e on e.id=i.empresa_id where i.id=?", String.class, resumo.id());
        InspecaoResumo resumoPublico = new InspecaoResumo(resumo.id(), resumo.veiculoId(), resumo.veiculoPlaca(), resumo.veiculoModelo(), resumo.tipoVeiculo(), "", resumo.checklistId(), resumo.checklist(), resumo.origem(), resumo.status(), resumo.prioridade(), "", null, resumo.prazo(), resumo.visibilidade(), null, null, resumo.dataCadastro(), resumo.dataAtualizacao(), resumo.totalItens(), resumo.achados(), resumo.totalServicos(), resumo.totalPecas(), resumo.evidencias());
        if (!mostrarValores) itens = itens.stream().map(item -> new InspecaoItem(item.id(), item.descricao(), item.prioridade(), item.resultado(), item.observacao(), null, null, null, null, null, null, item.ordem(), item.evidencias())).toList();
        return new PublicoInspecao(resumoPublico, itens, mostrarValores, empresaNome);
    }

    public void responder(String token, RespostaPublicaRequest request, String ip) {
        UUID valor; try { valor = UUID.fromString(token); } catch (RuntimeException ex) { throw new IllegalArgumentException("Link de inspeção inválido."); }
        if (request == null || request.resposta() == null) throw new IllegalArgumentException("Escolha autorizar ou recusar.");
        validarEnum(request.resposta(), "APROVADO", "RECUSADO");
        if (request.assinatura() != null && request.assinatura().length() > 2_000_000) throw new IllegalArgumentException("A assinatura excede o limite permitido.");
        int changed = jdbc.update("update inspecoes_veiculos set resposta_cliente=?, assinatura_cliente=?, assinatura_registrada_em=case when ? is null then null else now() end, resposta_ip=?, status=case when ?='RECUSADO' then 'RECUSADA' else 'EM_REVISAO' end, data_atualizacao=now(), versao=versao+1 where token_compartilhamento=? and token_expira_em>now() and data_fechamento is null",
            request.resposta(), request.assinatura(), request.assinatura(), ip, request.resposta(), valor);
        if (changed != 1) throw new IllegalArgumentException("Link expirado ou inspeção já encerrada.");
    }

    public Fechamento fechar(Long id, FecharInspecaoRequest request) {
        Long empresa = TenantAccess.requireCurrent(); InspecaoResumo resumo = resumo(id, empresa); exigirAberta(id, empresa);
        String modo = request == null ? "SEM_REGISTRO" : valor(request.modo(), "SEM_REGISTRO");
        validarEnum(modo, "SEM_REGISTRO", "ORDEM_SERVICO");
        Long osId = null; String numeroOs = null;
        if ("ORDEM_SERVICO".equals(modo)) {
            Long clienteId = jdbc.queryForObject("select cliente_id from veiculos where id=? and empresa_id=?", Long.class, resumo.veiculoId(), empresa);
            String numero = "INS-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16).toUpperCase();
            var os = ordemServicoService.create(new OrdemServicoRequest(empresa, numero, clienteId, resumo.veiculoId(), null,
                TipoOS.DIAGNOSTICO, PrioridadeOS.NORMAL, java.time.LocalDateTime.now(), null,
                request.quilometragemEntrada(), request.nivelCombustivelEntrada(),
                null, null, null, "Inspeção " + id + " — " + resumo.veiculoPlaca(), null,
                "Gerada pelo fechamento da inspeção " + id, null, null, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
                BigDecimal.ZERO, BigDecimal.ZERO, null, null, BigDecimal.ZERO, false, null, 90));
            osId = os.id(); numeroOs = os.numeroOS();
        }
        jdbc.update("update inspecoes_veiculos set status='CONCLUIDA', ordem_servico_id=?, data_fechamento=now(), token_compartilhamento=null, token_expira_em=null, data_atualizacao=now(), versao=versao+1 where id=? and empresa_id=?", osId, id, empresa);
        return new Fechamento(id, osId, numeroOs, "CONCLUIDA");
    }

    private void validarProdutoServico(Long empresa, Long produtoId, Long servicoId) {
        if (produtoId != null && produtoRepository.findByIdAndEmpresaId(produtoId, empresa).isEmpty()) throw new IllegalArgumentException("Peça não pertence à empresa autenticada.");
        if (servicoId != null && servicoRepository.findByIdAndEmpresaId(servicoId, empresa).isEmpty()) throw new IllegalArgumentException("Serviço não pertence à empresa autenticada.");
    }

    private void exigirVeiculoDaEmpresa(Long veiculoId, Long empresa) {
        Integer count = jdbc.queryForObject("select count(*) from veiculos where id=? and empresa_id=?", Integer.class, veiculoId, empresa);
        if (count == null || count != 1) throw new IllegalArgumentException("O veículo não pertence à empresa autenticada.");
    }

    private void exigirInspecao(Long id, Long empresa) { resumo(id, empresa); }
    private void exigirAberta(Long id, Long empresa) {
        String status;
        try { status = jdbc.queryForObject("select status from inspecoes_veiculos where id=? and empresa_id=?", String.class, id, empresa); }
        catch (EmptyResultDataAccessException ex) { throw new IllegalArgumentException("Inspeção não encontrada."); }
        if ("CONCLUIDA".equals(status) || "RECUSADA".equals(status)) throw new IllegalArgumentException("A inspeção já está encerrada e não pode ser alterada.");
    }

    private InspecaoResumo resumo(Long id, Long empresa) {
        try { return jdbc.queryForObject(INSPECAO_SELECT + " where i.id=? and i.empresa_id=?", RESUMO, id, empresa); }
        catch (EmptyResultDataAccessException ex) { throw new IllegalArgumentException("Inspeção não encontrada."); }
    }

    private InspecaoItem item(Long inspecaoId, Long itemId, Long empresa) {
        try { return jdbc.queryForObject("select it.id,it.descricao,it.prioridade,it.resultado,it.observacao,it.produto_id,it.servico_id,it.quantidade_produto,it.valor_produto,it.quantidade_servico,it.valor_servico,it.ordem,(select count(*) from inspecao_evidencias e where e.inspecao_item_id=it.id) evidencias from inspecao_itens it join inspecoes_veiculos i on i.id=it.inspecao_id where it.id=? and i.id=? and i.empresa_id=?", ITEM, itemId, inspecaoId, empresa); }
        catch (EmptyResultDataAccessException ex) { throw new IllegalArgumentException("Item de inspeção não encontrado."); }
    }

    private static String valor(String value, String fallback) { return value == null || value.isBlank() ? fallback : value.trim().toUpperCase(); }
    private static String vazioNulo(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private static void validarEnum(String value, String... allowed) { if (java.util.Arrays.stream(allowed).noneMatch(value::equals)) throw new IllegalArgumentException("Valor de checklist inválido: " + value); }

    private static final RowMapper<InspecaoResumo> RESUMO = (rs, n) -> new InspecaoResumo(rs.getLong("id"), rs.getLong("veiculo_id"), rs.getString("placa"), rs.getString("modelo"), rs.getString("tipo_veiculo"), rs.getString("cliente"), rs.getLong("checklist_id"), rs.getString("nome_checklist_snapshot"), rs.getString("origem"), rs.getString("status"), rs.getString("prioridade"), rs.getString("inspetor"), rs.getString("revisor"), rs.getObject("prazo", OffsetDateTime.class), rs.getString("visibilidade"), rs.getString("observacoes"), (Long) rs.getObject("ordem_servico_id"), rs.getTimestamp("data_cadastro").toInstant(), rs.getTimestamp("data_atualizacao").toInstant(), rs.getInt("total_itens"), rs.getInt("achados"), rs.getInt("total_servicos"), rs.getInt("total_pecas"), rs.getInt("evidencias"));
    private static final RowMapper<InspecaoItem> ITEM = (rs, n) -> new InspecaoItem(rs.getLong("id"), rs.getString("descricao"), rs.getString("prioridade"), rs.getString("resultado"), rs.getString("observacao"), (Long) rs.getObject("produto_id"), (Long) rs.getObject("servico_id"), rs.getBigDecimal("quantidade_produto"), rs.getBigDecimal("valor_produto"), rs.getBigDecimal("quantidade_servico"), rs.getBigDecimal("valor_servico"), rs.getInt("ordem"), rs.getInt("evidencias"));

    public record VeiculoOpcao(Long id, String placa, String modelo, String tipoVeiculo, String cliente) {}
    public record TemplateSnapshot(String nome, int versao) {}
    public record CriarInspecaoRequest(Long veiculoId, Long checklistId, String origem, String prioridade, String inspetor, String revisor, OffsetDateTime prazo, String visibilidade, String observacoes) {}
    public record AtualizarItemRequest(String resultado, String observacao) {}
    public record NovoItemRequest(String descricao, String prioridade, Long produtoId, Long servicoId) {}
    public record RespostaPublicaRequest(String resposta, String assinatura) {}
    public record FecharInspecaoRequest(String modo, Integer quilometragemEntrada,
            NivelCombustivel nivelCombustivelEntrada) {}
    public record Compartilhamento(String token, String url, OffsetDateTime expiraEm) {}
    public record Pagina<T>(List<T> content, int page, int size, long totalElements, int totalPages) {}
    public record InspecaoResumo(Long id, Long veiculoId, String veiculoPlaca, String veiculoModelo, String tipoVeiculo, String cliente, Long checklistId, String checklist, String origem, String status, String prioridade, String inspetor, String revisor, OffsetDateTime prazo, String visibilidade, String observacoes, Long ordemServicoId, java.time.Instant dataCadastro, java.time.Instant dataAtualizacao, int totalItens, int achados, int totalServicos, int totalPecas, int evidencias) {}
    public record InspecaoItem(Long id, String descricao, String prioridade, String resultado, String observacao, Long produtoId, Long servicoId, BigDecimal quantidadeProduto, BigDecimal valorProduto, BigDecimal quantidadeServico, BigDecimal valorServico, int ordem, int evidencias) {}
    public record InspecaoDetalhe(InspecaoResumo inspecao, List<InspecaoItem> itens) {}
    public record PublicoInspecao(InspecaoResumo inspecao, List<InspecaoItem> itens, boolean exibirValores, String empresa) {}
    public record Fechamento(Long inspecaoId, Long ordemServicoId, String numeroOrdemServico, String status) {}
    public record Evidencia(Long id, String nomeArquivo, String tipoConteudo, long tamanhoBytes) {}
}
