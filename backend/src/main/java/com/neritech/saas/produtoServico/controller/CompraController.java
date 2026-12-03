package com.neritech.saas.produtoServico.controller;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import com.neritech.saas.common.tenancy.TenantAccess;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Date;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/v1/compras")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_compra_visualizar_compras') or hasAuthority('perm_compra_adicionar_compras')")
public class CompraController {
    private final JdbcTemplate jdbc;
    public CompraController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private static final Map<String,String> COLUNAS_TRIBUTOS_REFORMA = colunasTributosReforma();
    private static Map<String,String> colunasTributosReforma() {
        Map<String,String> colunas=new LinkedHashMap<>();
        String pares="iiBaseCalculo=ii_base_calculo;iiDespesasAduaneiras=ii_despesas_aduaneiras;iiValor=ii_valor;iiIof=ii_iof;"+
            "baseCalculo=base_calculo;ibsUfAliquota=ibs_uf_aliquota;ibsUfReducaoAliquota=ibs_uf_reducao_aliquota;ibsUfAliquotaEfetiva=ibs_uf_aliquota_efetiva;ibsUfPercentualDiferimento=ibs_uf_percentual_diferimento;ibsUfValorDiferimento=ibs_uf_valor_diferimento;ibsUfCashback=ibs_uf_cashback;ibsUfValor=ibs_uf_valor;"+
            "ibsMunicipioAliquota=ibs_municipio_aliquota;ibsMunicipioReducaoAliquota=ibs_municipio_reducao_aliquota;ibsMunicipioAliquotaEfetiva=ibs_municipio_aliquota_efetiva;ibsMunicipioPercentualDiferimento=ibs_municipio_percentual_diferimento;ibsMunicipioValorDiferimento=ibs_municipio_valor_diferimento;ibsMunicipioCashback=ibs_municipio_cashback;ibsMunicipioValor=ibs_municipio_valor;"+
            "cbsAliquota=cbs_aliquota;cbsReducaoAliquota=cbs_reducao_aliquota;cbsAliquotaEfetiva=cbs_aliquota_efetiva;cbsPercentualDiferimento=cbs_percentual_diferimento;cbsValorDiferimento=cbs_valor_diferimento;cbsCashback=cbs_cashback;cbsValor=cbs_valor;ibsValorTotal=ibs_valor_total;"+
            "creditoPresumidoBaseCalculo=credito_presumido_base_calculo;creditoPresumidoIbsAliquota=credito_presumido_ibs_aliquota;creditoPresumidoIbsValor=credito_presumido_ibs_valor;creditoPresumidoIbsSuspensivo=credito_presumido_ibs_suspensivo;creditoPresumidoCbsAliquota=credito_presumido_cbs_aliquota;creditoPresumidoCbsValor=credito_presumido_cbs_valor;creditoPresumidoCbsSuspensivo=credito_presumido_cbs_suspensivo;"+
            "zfmValorSaldoDevedor=zfm_valor_saldo_devedor;regularIbsUfAliquota=regular_ibs_uf_aliquota;regularIbsUfValor=regular_ibs_uf_valor;regularIbsMunicipioAliquota=regular_ibs_municipio_aliquota;regularIbsMunicipioValor=regular_ibs_municipio_valor;regularCbsAliquota=regular_cbs_aliquota;regularCbsValor=regular_cbs_valor;"+
            "governamentalIbsUfAliquota=governamental_ibs_uf_aliquota;governamentalIbsUfValor=governamental_ibs_uf_valor;governamentalIbsMunicipioAliquota=governamental_ibs_municipio_aliquota;governamentalIbsMunicipioValor=governamental_ibs_municipio_valor;governamentalCbsAliquota=governamental_cbs_aliquota;governamentalCbsValor=governamental_cbs_valor;"+
            "monofasicoQuantidade=monofasico_quantidade;monofasicoIbsAliquotaAdRem=monofasico_ibs_aliquota_ad_rem;monofasicoIbsValor=monofasico_ibs_valor;monofasicoCbsAliquotaAdRem=monofasico_cbs_aliquota_ad_rem;monofasicoCbsValor=monofasico_cbs_valor;"+
            "monofasicoRetencaoQuantidade=monofasico_retencao_quantidade;monofasicoRetencaoIbsAliquotaAdRem=monofasico_retencao_ibs_aliquota_ad_rem;monofasicoRetencaoIbsValor=monofasico_retencao_ibs_valor;monofasicoRetencaoCbsAliquotaAdRem=monofasico_retencao_cbs_aliquota_ad_rem;monofasicoRetencaoCbsValor=monofasico_retencao_cbs_valor;"+
            "monofasicoAnteriorQuantidade=monofasico_anterior_quantidade;monofasicoAnteriorIbsAliquotaAdRem=monofasico_anterior_ibs_aliquota_ad_rem;monofasicoAnteriorIbsValor=monofasico_anterior_ibs_valor;monofasicoAnteriorCbsAliquotaAdRem=monofasico_anterior_cbs_aliquota_ad_rem;monofasicoAnteriorCbsValor=monofasico_anterior_cbs_valor;"+
            "diferimentoIbsPercentual=diferimento_ibs_percentual;diferimentoIbsValor=diferimento_ibs_valor;diferimentoCbsPercentual=diferimento_cbs_percentual;diferimentoCbsValor=diferimento_cbs_valor;diferimentoIbsTotal=diferimento_ibs_total;diferimentoCbsTotal=diferimento_cbs_total;"+
            "ajusteValorIbs=ajuste_valor_ibs;ajusteValorCbs=ajuste_valor_cbs;transferenciaIbsValor=transferencia_ibs_valor;transferenciaCbsValor=transferencia_cbs_valor;estornoIbsValor=estorno_ibs_valor;estornoCbsValor=estorno_cbs_valor";
        for(String par:pares.split(";")){String[] partes=par.split("=");colunas.put(partes[0],partes[1]);}
        return Collections.unmodifiableMap(colunas);
    }

    public record CompraRequest(@NotNull Long empresaId, @NotNull Long fornecedorId, @NotBlank String numeroDocumento,
                                String serieDocumento, String modeloDocumento, String chaveNfe,
                                @NotNull LocalDate dataEmissao, @NotNull LocalDate dataLancamento,
                                LocalDate dataSaida, BigDecimal valorTotal, String dadosAdicionais,
                                String destinoOperacao, String tipoDocumento, String tipoFrete,
                                Boolean notaFiscalFrete, Boolean freteDespesasBaseIcmsSt,
                                Boolean freteDespesasBaseIpi, Boolean deduzirIcmsDesonerado,
                                Boolean despesasIndividualizadas, BigDecimal valorFrete,
                                BigDecimal valorDespesas, BigDecimal valorDesconto,
                                String tipoEnteGovernamental, String tipoOperacaoGovernamental) {}
    public record AutorizacaoCompraRequest(Boolean atualizarPrecosItens) {}
    public record ParcelaFinanceiraRequest(@NotBlank String descricao, String numeroDocumento, String tipoDocumento,
                                           Long contaBancariaId, @NotNull LocalDate vencimento, @NotNull BigDecimal valor) {}
    public record FinanceiroCompraRequest(@NotNull Long planoContasId, Long centroCustoId,
                                          @NotNull LocalDate vencimentoPrimeiraParcela,
                                          @NotNull Integer quantidadeParcelas, Integer intervaloDias,
                                          @NotNull List<@Valid ParcelaFinanceiraRequest> parcelas) {}

    public record DadosFiscaisItemCompra(String regimeTributario, String cstIcms, String origemIcms,
                                         String modalidadeBcIcms, BigDecimal reducaoBcIcms,
                                         BigDecimal baseCalculoIcms, BigDecimal aliquotaIcms, BigDecimal valorIcms,
                                         BigDecimal baseCalculoFcp, BigDecimal aliquotaFcp, BigDecimal valorFcp,
                                         BigDecimal valorIcmsDesonerado, String motivoDesoneracaoIcms,
                                         String modalidadeBcIcmsSt, BigDecimal mvaIcmsSt, BigDecimal reducaoBcIcmsSt,
                                         BigDecimal baseCalculoFcpSt, BigDecimal aliquotaFcpSt, BigDecimal valorFcpSt,
                                         BigDecimal baseIcmsStRetido, BigDecimal valorIcmsStRetido,
                                         String cstIpi, BigDecimal aliquotaIpi, BigDecimal baseCalculoIpi,
                                         BigDecimal valorIpi,
                                         String cstPis, String tipoCalculoPis, BigDecimal aliquotaPis,
                                         BigDecimal baseCalculoPis, BigDecimal valorUnidadePis, BigDecimal valorTotalPis,
                                         String tipoCalculoPisSt, BigDecimal aliquotaPisSt, BigDecimal baseCalculoPisSt,
                                         BigDecimal valorUnidadePisSt, BigDecimal valorTotalPisSt,
                                         String cstCofins, String tipoCalculoCofins, BigDecimal aliquotaCofins,
                                         BigDecimal baseCalculoCofins, BigDecimal valorUnidadeCofins, BigDecimal valorTotalCofins,
                                         String tipoCalculoCofinsSt, BigDecimal aliquotaCofinsSt, BigDecimal baseCalculoCofinsSt,
                                         BigDecimal valorUnidadeCofinsSt, BigDecimal valorTotalCofinsSt,
                                         BigDecimal aliquotaIcmsFcpInterestadual, BigDecimal baseIcmsInterestadual,
                                         BigDecimal aliquotaIcmsUfDestino, BigDecimal aliquotaIcmsInterestadual,
                                         BigDecimal percentualPartilhaIcms, BigDecimal valorIcmsDestinatario,
                                         BigDecimal valorIcmsRemetente, BigDecimal valorIcmsFcpInterestadual,
                                         DadosReformaTributariaCompra reformaTributaria) {}
    public record DadosReformaTributariaCompra(String cstIbsCbs, String classificacaoTributaria,
                                                String codigoCreditoPresumido, String zfmPeriodoApuracao,
                                                String zfmClassificacaoApropriacao, String cstRegular,
                                                String classificacaoRegular, String ajustePeriodoApuracao,
                                                Map<String,BigDecimal> valores) {}
    public record ItemCompraRequest(@NotNull Long produtoId, @NotNull BigDecimal quantidade,
                                    @NotNull BigDecimal valorUnitario, BigDecimal desconto, String numeroOs,
                                    String fabricante, String ncm, String cfop, DadosFiscaisItemCompra fiscais) {}

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_compra_adicionar_compras')")
    public Map<String,Object> criar(@Valid @RequestBody CompraRequest req) {
        validarEmpresa(req.empresaId()); validarFornecedor(req.empresaId(),req.fornecedorId());
        BigDecimal frete=valor(req.valorFrete()), despesas=valor(req.valorDespesas()), desconto=valor(req.valorDesconto());
        BigDecimal valor=req.valorTotal()==null?frete.add(despesas).subtract(desconto):req.valorTotal();
        if(valor.signum()<0||frete.signum()<0||despesas.signum()<0||desconto.signum()<0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Os valores da compra não podem ser negativos.");
        if(req.dataLancamento().isBefore(req.dataEmissao()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"A data de lançamento não pode ser anterior à emissão.");
        Long id=jdbc.queryForObject("""
            INSERT INTO lancamentos_compra(empresa_id,fornecedor_id,numero_documento,serie_documento,modelo_documento,chave_nfe,
              data_emissao,data_lancamento,data_saida,valor_total,dados_adicionais,destino_operacao,tipo_documento,tipo_frete,
              nota_fiscal_frete,frete_despesas_base_icms_st,frete_despesas_base_ipi,deduzir_icms_desonerado,
              despesas_individualizadas,valor_frete,valor_despesas,valor_desconto,tipo_ente_governamental,tipo_operacao_governamental)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id
            """,Long.class,req.empresaId(),req.fornecedorId(),req.numeroDocumento().trim(),req.serieDocumento(),req.modeloDocumento(),
            req.chaveNfe(),Date.valueOf(req.dataEmissao()),Date.valueOf(req.dataLancamento()),
            req.dataSaida()==null?null:Date.valueOf(req.dataSaida()),valor,req.dadosAdicionais(),
            padrao(req.destinoOperacao(),"1 - Operação interna"),req.tipoDocumento(),padrao(req.tipoFrete(),"Destinatário"),
            Boolean.TRUE.equals(req.notaFiscalFrete()),Boolean.TRUE.equals(req.freteDespesasBaseIcmsSt()),
            Boolean.TRUE.equals(req.freteDespesasBaseIpi()),Boolean.TRUE.equals(req.deduzirIcmsDesonerado()),
            Boolean.TRUE.equals(req.despesasIndividualizadas()),frete,despesas,desconto,
            req.tipoEnteGovernamental(),req.tipoOperacaoGovernamental());
        return obter(id,req.empresaId());
    }

    @GetMapping
    public List<Map<String,Object>> listar(@RequestParam Long empresaId,
            @RequestParam(required=false) String search, @RequestParam(required=false) String situacao,
            @RequestParam(required=false) String codigo, @RequestParam(required=false) String numeroDocumento,
            @RequestParam(required=false) String dataLancamento, @RequestParam(required=false) String fornecedor,
            @RequestParam(required=false) String numeroOs, @RequestParam(required=false) BigDecimal valorTotal,
            @RequestParam(required=false) String agrupamento) {
        TenantAccess.require(empresaId);
        String termo = search == null ? "" : search.trim();
        String estado = situacao == null ? "" : situacao.trim().toUpperCase(Locale.ROOT);
        String codigoInformado = codigo == null ? "" : codigo.trim();
        String documento = numeroDocumento == null ? "" : numeroDocumento.trim();
        String fornecedorInformado = fornecedor == null ? "" : fornecedor.trim();
        String numeroOsInformado = numeroOs == null ? "" : numeroOs.trim();
        String dataInformada = dataLancamento == null ? "" : dataLancamento.trim();
        String filtroAgrupamento = agrupamento == null ? "" : agrupamento.trim().toUpperCase(Locale.ROOT);
        if (!dataInformada.isEmpty()) {
            try { LocalDate.parse(dataInformada); }
            catch (Exception e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Data de lançamento inválida."); }
        }
        if (!filtroAgrupamento.isEmpty() && !Set.of("AGRUPADA","NAO_AGRUPADA").contains(filtroAgrupamento))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Filtro de agrupamento inválido.");
        return jdbc.query("""
            SELECT c.id,c.situacao,c.numero_documento,c.serie_documento,c.modelo_documento,c.chave_nfe,
                   c.data_emissao,c.data_lancamento,c.data_saida,c.valor_total,c.xml_nome_arquivo,c.agrupamento_id,
                   c.fornecedor_id,COALESCE(f.nome_fantasia,f.razao_social,c.nome_fornecedor,'Não informado') fornecedor,
                   COALESCE(e.nome_fantasia,e.razao_social,'') empresa,
                   CASE WHEN c.agrupamento_id IS NULL THEN 'Não' ELSE 'Sim' END agrupamento
            FROM lancamentos_compra c JOIN empresa e ON e.id=c.empresa_id
            LEFT JOIN fornecedores f ON f.id=c.fornecedor_id AND f.empresa_id=c.empresa_id
            WHERE c.empresa_id=? AND (?='' OR c.situacao=?)
              AND (?='' OR CAST(c.id AS text) LIKE '%'||?||'%' OR COALESCE(c.numero_documento,'') ILIKE '%'||?||'%'
                   OR COALESCE(f.nome_fantasia,f.razao_social,c.nome_fornecedor,'') ILIKE '%'||?||'%')
              AND (?='' OR CAST(c.id AS text) ILIKE '%'||?||'%')
              AND (?='' OR COALESCE(c.numero_documento,'') ILIKE '%'||?||'%')
              AND (?='' OR CAST(c.data_lancamento AS text)=?)
              AND (?='' OR COALESCE(f.nome_fantasia,f.razao_social,c.nome_fornecedor,'') ILIKE '%'||?||'%')
              AND (?='' OR EXISTS (SELECT 1 FROM itens_lancamento_compra i
                                   WHERE i.lancamento_id=c.id AND COALESCE(i.numero_os,'') ILIKE '%'||?||'%'))
              AND (?::numeric IS NULL OR c.valor_total=?)
              AND (?='' OR (?='AGRUPADA' AND c.agrupamento_id IS NOT NULL) OR (?='NAO_AGRUPADA' AND c.agrupamento_id IS NULL))
            ORDER BY c.data_lancamento DESC,c.id DESC
            """, (rs,n) -> {
                Map<String,Object> row = new LinkedHashMap<>();
                row.put("id",rs.getLong("id")); row.put("codigo",String.valueOf(rs.getLong("id")));
                row.put("situacao",rs.getString("situacao")); row.put("numeroDocumento",rs.getString("numero_documento"));
                row.put("serieDocumento",rs.getString("serie_documento")); row.put("modeloDocumento",rs.getString("modelo_documento"));
                row.put("chaveNfe",rs.getString("chave_nfe")); row.put("dataEmissao",rs.getDate("data_emissao"));
                row.put("dataLancamento",rs.getDate("data_lancamento")); row.put("dataSaida",rs.getDate("data_saida"));
                row.put("valorTotal",rs.getBigDecimal("valor_total")); row.put("xmlNomeArquivo",rs.getString("xml_nome_arquivo"));
                row.put("fornecedorId",rs.getObject("fornecedor_id")); row.put("fornecedor",rs.getString("fornecedor"));
                row.put("empresa",rs.getString("empresa")); row.put("agrupamento",rs.getString("agrupamento"));
                row.put("agrupamentoId",rs.getObject("agrupamento_id")); return row;
            }, empresaId, estado, estado, termo, termo, termo, termo,
            codigoInformado,codigoInformado,documento,documento,dataInformada,dataInformada,
            fornecedorInformado,fornecedorInformado,numeroOsInformado,numeroOsInformado,valorTotal,valorTotal,
            filtroAgrupamento,filtroAgrupamento,filtroAgrupamento);
    }

    @GetMapping("/insumos")
    public List<Map<String,Object>> listarInsumos(@RequestParam Long empresaId,@RequestParam(required=false) String search) {
        TenantAccess.require(empresaId);
        String termo=search==null?"":search.trim();
        return jdbc.query("""
            SELECT p.id,p.nome,p.codigo_interno,p.codigo_barras,p.codigo_fabricante,p.marca,p.preco_custo,p.preco_venda,
                   COALESCE(c.nome,'') categoria,COALESCE(u.sigla,'') unidade
            FROM produtos p LEFT JOIN categorias_produtos c ON c.id=p.categoria_id
              LEFT JOIN unidades_medida u ON u.id=p.unidade_medida_id
            WHERE p.empresa_id=? AND p.ativo=TRUE AND p.tipo_produto='INSUMO'
              AND (?='' OR p.nome ILIKE '%'||?||'%' OR p.codigo_interno ILIKE '%'||?||'%'
                   OR COALESCE(p.codigo_barras,'') ILIKE '%'||?||'%' OR COALESCE(p.codigo_fabricante,'') ILIKE '%'||?||'%'
                   OR COALESCE(p.marca,'') ILIKE '%'||?||'%')
            ORDER BY p.nome,p.id LIMIT 100
            """,(rs,n)->{Map<String,Object> item=new LinkedHashMap<>();item.put("id",rs.getLong("id"));item.put("nome",rs.getString("nome"));item.put("codigoInterno",rs.getString("codigo_interno"));item.put("codigoBarras",rs.getString("codigo_barras"));item.put("codigoFabricante",rs.getString("codigo_fabricante"));item.put("marca",rs.getString("marca"));item.put("precoCusto",rs.getBigDecimal("preco_custo"));item.put("precoVenda",rs.getBigDecimal("preco_venda"));item.put("categoriaNome",rs.getString("categoria"));item.put("unidade",rs.getString("unidade"));return item;},empresaId,termo,termo,termo,termo,termo,termo);
    }

    @PostMapping(value="/importacao-xml", consumes="multipart/form-data")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_compra_importacao_xml_compras') or hasAuthority('perm_compra_adicionar_compras')")
    public Map<String,Object> importarXml(@RequestParam Long empresaId, @RequestPart("arquivo") MultipartFile arquivo) {
        if (arquivo == null || arquivo.isEmpty() || arquivo.getSize() > 15_000_000L)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Selecione um XML de até 15 MB.");
        validarEmpresa(empresaId);
        DadosNfe nota;
        try {
            nota=lerNfe(arquivo);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Não foi possível interpretar o XML da NF-e.");
        }
        if (nota.chave()==null||nota.chave().length()!=44||nota.numero()==null||nota.emissao()==null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"O arquivo não contém uma NF-e válida (chave, número e data de emissão).");
        Long existente=jdbc.query("SELECT id FROM lancamentos_compra WHERE empresa_id=? AND chave_nfe=?",rs->rs.next()?rs.getLong(1):null,empresaId,nota.chave());
        if(existente!=null)throw new ResponseStatusException(HttpStatus.CONFLICT,"Esta NF-e já foi importada no lançamento "+existente+".");
        Long fornecedorId=localizarFornecedor(empresaId,nota.cnpj());
        Long id=jdbc.queryForObject("""
            INSERT INTO lancamentos_compra(empresa_id,fornecedor_id,situacao,numero_documento,serie_documento,modelo_documento,chave_nfe,
                data_emissao,data_lancamento,data_saida,valor_total,cnpj_fornecedor,nome_fornecedor,xml_nome_arquivo,xml_conteudo)
            VALUES(?,?,'ABERTA',?,?,?,?,?,CURRENT_DATE,?,?,?,?,?,?) RETURNING id
            """,Long.class,empresaId,fornecedorId,nota.numero(),nota.serie(),nota.modelo(),nota.chave(),Date.valueOf(nota.emissao()),
            nota.saida()==null?null:Date.valueOf(nota.saida()),nota.total(),nota.cnpj(),nota.nome(),arquivo.getOriginalFilename(),nota.conteudo());
        salvarItens(nota.documento(),id);
        return obter(id,empresaId);
    }

    private record DadosNfe(Document documento,String chave,String numero,String serie,String modelo,String cnpj,String nome,
                            LocalDate emissao,LocalDate saida,BigDecimal total,String conteudo) {}
    private DadosNfe lerNfe(MultipartFile arquivo) throws Exception {
        byte[] bytes=arquivo.getBytes();
        DocumentBuilderFactory factory=DocumentBuilderFactory.newInstance();factory.setNamespaceAware(true);
        factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl",true);
        factory.setFeature("http://xml.org/sax/features/external-general-entities",false);
        factory.setFeature("http://xml.org/sax/features/external-parameter-entities",false);
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD,"");factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA,"");
        Document doc=factory.newDocumentBuilder().parse(new ByteArrayInputStream(bytes));
        String chave=atributoPorNome(doc,"Id");if(chave!=null&&chave.startsWith("NFe"))chave=chave.substring(3);
        String emissao=texto(doc,"dhEmi");if(emissao==null)emissao=texto(doc,"dEmi");
        String saida=texto(doc,"dhSaiEnt");
        return new DadosNfe(doc,chave,texto(doc,"nNF"),texto(doc,"serie"),texto(doc,"mod"),digitos(texto(doc,"CNPJ")),
            textoPrimeiroEmissor(doc,"xNome"),emissao==null?null:interpretarData(emissao),saida==null?null:interpretarData(saida),
            decimal(texto(doc,"vNF")),new String(bytes,StandardCharsets.UTF_8));
    }

    @GetMapping("/{id}")
    public Map<String,Object> obter(@PathVariable Long id,@RequestParam Long empresaId) {
        TenantAccess.require(empresaId);
        Map<String,Object> compra = jdbc.query("""
            SELECT c.id,c.empresa_id,c.fornecedor_id,c.situacao,c.numero_documento,c.serie_documento,c.modelo_documento,c.chave_nfe,
            c.data_emissao,c.data_lancamento,c.data_saida,c.valor_total,c.nome_fornecedor,c.cnpj_fornecedor,c.xml_nome_arquivo,
            c.dados_adicionais,c.destino_operacao,c.tipo_documento,c.tipo_frete,c.nota_fiscal_frete,c.frete_despesas_base_icms_st,
            c.frete_despesas_base_ipi,c.deduzir_icms_desonerado,c.despesas_individualizadas,c.valor_frete,c.valor_despesas,
            c.valor_desconto,c.tipo_ente_governamental,c.tipo_operacao_governamental,
            COALESCE(f.nome_fantasia,f.razao_social,c.nome_fornecedor,'Não informado') fornecedor
            FROM lancamentos_compra c LEFT JOIN fornecedores f ON f.id=c.fornecedor_id AND f.empresa_id=c.empresa_id
            WHERE c.id=? AND c.empresa_id=?
            """,rs->{if(!rs.next())return null;Map<String,Object> m=new LinkedHashMap<>();m.put("id",rs.getLong("id"));m.put("empresaId",rs.getLong("empresa_id"));m.put("fornecedorId",rs.getObject("fornecedor_id"));m.put("situacao",rs.getString("situacao"));m.put("numeroDocumento",rs.getString("numero_documento"));m.put("serieDocumento",rs.getString("serie_documento"));m.put("modeloDocumento",rs.getString("modelo_documento"));m.put("chaveNfe",rs.getString("chave_nfe"));m.put("dataEmissao",rs.getDate("data_emissao"));m.put("dataLancamento",rs.getDate("data_lancamento"));m.put("dataSaida",rs.getDate("data_saida"));m.put("valorTotal",rs.getBigDecimal("valor_total"));m.put("nomeFornecedor",rs.getString("nome_fornecedor"));m.put("cnpjFornecedor",rs.getString("cnpj_fornecedor"));m.put("xmlNomeArquivo",rs.getString("xml_nome_arquivo"));m.put("dadosAdicionais",rs.getString("dados_adicionais"));m.put("destinoOperacao",rs.getString("destino_operacao"));m.put("tipoDocumento",rs.getString("tipo_documento"));m.put("tipoFrete",rs.getString("tipo_frete"));m.put("notaFiscalFrete",rs.getBoolean("nota_fiscal_frete"));m.put("freteDespesasBaseIcmsSt",rs.getBoolean("frete_despesas_base_icms_st"));m.put("freteDespesasBaseIpi",rs.getBoolean("frete_despesas_base_ipi"));m.put("deduzirIcmsDesonerado",rs.getBoolean("deduzir_icms_desonerado"));m.put("despesasIndividualizadas",rs.getBoolean("despesas_individualizadas"));m.put("valorFrete",rs.getBigDecimal("valor_frete"));m.put("valorDespesas",rs.getBigDecimal("valor_despesas"));m.put("valorDesconto",rs.getBigDecimal("valor_desconto"));m.put("tipoEnteGovernamental",rs.getString("tipo_ente_governamental"));m.put("tipoOperacaoGovernamental",rs.getString("tipo_operacao_governamental"));m.put("fornecedor",rs.getString("fornecedor"));m.put("codigo","Lançamento - "+id);return m;},id,empresaId);
        if(compra==null) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Compra não encontrada.");
        compra.put("itens",jdbc.query("SELECT i.*,p.codigo_interno FROM itens_lancamento_compra i LEFT JOIN produtos p ON p.id=i.produto_id WHERE i.lancamento_id=? ORDER BY i.id",(rs,n)->{Map<String,Object> i=new LinkedHashMap<>();i.put("id",rs.getLong("id"));i.put("produtoId",rs.getObject("produto_id"));i.put("codigoFornecedor",rs.getString("codigo_produto_fornecedor"));i.put("codigoInterno",rs.getString("codigo_interno"));i.put("codigoBarras",rs.getString("codigo_barras"));i.put("numeroOs",rs.getString("numero_os"));i.put("descricao",rs.getString("descricao"));i.put("ncm",rs.getString("ncm"));i.put("cfop",rs.getString("cfop"));i.put("unidade",rs.getString("unidade"));i.put("quantidade",rs.getBigDecimal("quantidade"));i.put("valorUnitario",rs.getBigDecimal("valor_unitario"));i.put("desconto",rs.getBigDecimal("desconto"));i.put("valorTotal",rs.getBigDecimal("valor_total"));i.put("fabricante",rs.getString("fabricante"));Map<String,Object> f=new LinkedHashMap<>();f.put("regimeTributario",rs.getString("regime_tributario"));f.put("cstIcms",rs.getString("cst_icms"));f.put("origemIcms",rs.getString("origem_icms"));f.put("modalidadeBcIcms",rs.getString("modalidade_bc_icms"));f.put("reducaoBcIcms",rs.getBigDecimal("reducao_bc_icms"));f.put("baseCalculoIcms",rs.getBigDecimal("base_calculo_icms"));f.put("aliquotaIcms",rs.getBigDecimal("aliquota_icms"));f.put("valorIcms",rs.getBigDecimal("valor_icms"));f.put("baseCalculoFcp",rs.getBigDecimal("base_calculo_fcp"));f.put("aliquotaFcp",rs.getBigDecimal("aliquota_fcp"));f.put("valorFcp",rs.getBigDecimal("valor_fcp"));f.put("valorIcmsDesonerado",rs.getBigDecimal("valor_icms_desonerado"));f.put("motivoDesoneracaoIcms",rs.getString("motivo_desoneracao_icms"));f.put("modalidadeBcIcmsSt",rs.getString("modalidade_bc_icms_st"));f.put("mvaIcmsSt",rs.getBigDecimal("mva_icms_st"));f.put("reducaoBcIcmsSt",rs.getBigDecimal("reducao_bc_icms_st"));f.put("baseCalculoFcpSt",rs.getBigDecimal("base_calculo_fcp_st"));f.put("aliquotaFcpSt",rs.getBigDecimal("aliquota_fcp_st"));f.put("valorFcpSt",rs.getBigDecimal("valor_fcp_st"));f.put("baseIcmsStRetido",rs.getBigDecimal("base_icms_st_retido"));f.put("valorIcmsStRetido",rs.getBigDecimal("valor_icms_st_retido"));f.put("cstIpi",rs.getString("cst_ipi"));f.put("aliquotaIpi",rs.getBigDecimal("aliquota_ipi"));f.put("baseCalculoIpi",rs.getBigDecimal("base_calculo_ipi"));f.put("valorIpi",rs.getBigDecimal("valor_ipi"));
            f.put("cstPis",rs.getString("cst_pis"));f.put("tipoCalculoPis",rs.getString("tipo_calculo_pis"));f.put("aliquotaPis",rs.getBigDecimal("aliquota_pis"));f.put("baseCalculoPis",rs.getBigDecimal("base_calculo_pis"));f.put("valorUnidadePis",rs.getBigDecimal("valor_unidade_pis"));f.put("valorTotalPis",rs.getBigDecimal("valor_total_pis"));f.put("tipoCalculoPisSt",rs.getString("tipo_calculo_pis_st"));f.put("aliquotaPisSt",rs.getBigDecimal("aliquota_pis_st"));f.put("baseCalculoPisSt",rs.getBigDecimal("base_calculo_pis_st"));f.put("valorUnidadePisSt",rs.getBigDecimal("valor_unidade_pis_st"));f.put("valorTotalPisSt",rs.getBigDecimal("valor_total_pis_st"));
            f.put("cstCofins",rs.getString("cst_cofins"));f.put("tipoCalculoCofins",rs.getString("tipo_calculo_cofins"));f.put("aliquotaCofins",rs.getBigDecimal("aliquota_cofins"));f.put("baseCalculoCofins",rs.getBigDecimal("base_calculo_cofins"));f.put("valorUnidadeCofins",rs.getBigDecimal("valor_unidade_cofins"));f.put("valorTotalCofins",rs.getBigDecimal("valor_total_cofins"));f.put("tipoCalculoCofinsSt",rs.getString("tipo_calculo_cofins_st"));f.put("aliquotaCofinsSt",rs.getBigDecimal("aliquota_cofins_st"));f.put("baseCalculoCofinsSt",rs.getBigDecimal("base_calculo_cofins_st"));f.put("valorUnidadeCofinsSt",rs.getBigDecimal("valor_unidade_cofins_st"));f.put("valorTotalCofinsSt",rs.getBigDecimal("valor_total_cofins_st"));
            f.put("aliquotaIcmsFcpInterestadual",rs.getBigDecimal("aliquota_icms_fcp_interestadual"));f.put("baseIcmsInterestadual",rs.getBigDecimal("base_icms_interestadual"));f.put("aliquotaIcmsUfDestino",rs.getBigDecimal("aliquota_icms_uf_destino"));f.put("aliquotaIcmsInterestadual",rs.getBigDecimal("aliquota_icms_interestadual"));f.put("percentualPartilhaIcms",rs.getBigDecimal("percentual_partilha_icms"));f.put("valorIcmsDestinatario",rs.getBigDecimal("valor_icms_destinatario"));f.put("valorIcmsRemetente",rs.getBigDecimal("valor_icms_remetente"));f.put("valorIcmsFcpInterestadual",rs.getBigDecimal("valor_icms_fcp_interestadual"));i.put("fiscais",f);return i;},id));
        Map<Long,Map<String,Object>> tributosAdicionais = new HashMap<>();
        jdbc.query("SELECT * FROM itens_lancamento_compra WHERE lancamento_id=?",rs->{Map<String,Object> f=new LinkedHashMap<>();
            f.put("cstPis",rs.getString("cst_pis"));f.put("tipoCalculoPis",rs.getString("tipo_calculo_pis"));f.put("aliquotaPis",rs.getBigDecimal("aliquota_pis"));f.put("baseCalculoPis",rs.getBigDecimal("base_calculo_pis"));f.put("valorUnidadePis",rs.getBigDecimal("valor_unidade_pis"));f.put("valorTotalPis",rs.getBigDecimal("valor_total_pis"));f.put("tipoCalculoPisSt",rs.getString("tipo_calculo_pis_st"));f.put("aliquotaPisSt",rs.getBigDecimal("aliquota_pis_st"));f.put("baseCalculoPisSt",rs.getBigDecimal("base_calculo_pis_st"));f.put("valorUnidadePisSt",rs.getBigDecimal("valor_unidade_pis_st"));f.put("valorTotalPisSt",rs.getBigDecimal("valor_total_pis_st"));
            f.put("cstCofins",rs.getString("cst_cofins"));f.put("tipoCalculoCofins",rs.getString("tipo_calculo_cofins"));f.put("aliquotaCofins",rs.getBigDecimal("aliquota_cofins"));f.put("baseCalculoCofins",rs.getBigDecimal("base_calculo_cofins"));f.put("valorUnidadeCofins",rs.getBigDecimal("valor_unidade_cofins"));f.put("valorTotalCofins",rs.getBigDecimal("valor_total_cofins"));f.put("tipoCalculoCofinsSt",rs.getString("tipo_calculo_cofins_st"));f.put("aliquotaCofinsSt",rs.getBigDecimal("aliquota_cofins_st"));f.put("baseCalculoCofinsSt",rs.getBigDecimal("base_calculo_cofins_st"));f.put("valorUnidadeCofinsSt",rs.getBigDecimal("valor_unidade_cofins_st"));f.put("valorTotalCofinsSt",rs.getBigDecimal("valor_total_cofins_st"));
            f.put("aliquotaIcmsFcpInterestadual",rs.getBigDecimal("aliquota_icms_fcp_interestadual"));f.put("baseIcmsInterestadual",rs.getBigDecimal("base_icms_interestadual"));f.put("aliquotaIcmsUfDestino",rs.getBigDecimal("aliquota_icms_uf_destino"));f.put("aliquotaIcmsInterestadual",rs.getBigDecimal("aliquota_icms_interestadual"));f.put("percentualPartilhaIcms",rs.getBigDecimal("percentual_partilha_icms"));f.put("valorIcmsDestinatario",rs.getBigDecimal("valor_icms_destinatario"));f.put("valorIcmsRemetente",rs.getBigDecimal("valor_icms_remetente"));f.put("valorIcmsFcpInterestadual",rs.getBigDecimal("valor_icms_fcp_interestadual"));tributosAdicionais.put(rs.getLong("id"),f);
        },id);
        @SuppressWarnings("unchecked") List<Map<String,Object>> itens = (List<Map<String,Object>>) compra.get("itens");
        itens.forEach(item -> {Map<String,Object> fiscais=(Map<String,Object>)item.get("fiscais");fiscais.putAll(tributosAdicionais.getOrDefault(((Number)item.get("id")).longValue(),Map.of()));});
        jdbc.query("SELECT * FROM tributos_reforma_item_compra r JOIN itens_lancamento_compra i ON i.id=r.item_compra_id WHERE i.lancamento_id=?",rs->{
            long idItem = rs.getLong("item_compra_id");
            Map<String,BigDecimal> valores=new LinkedHashMap<>();for(Map.Entry<String,String> coluna:COLUNAS_TRIBUTOS_REFORMA.entrySet()) valores.put(coluna.getKey(),rs.getBigDecimal(coluna.getValue()));
            Map<String,Object> reforma=new LinkedHashMap<>();reforma.put("cstIbsCbs",rs.getString("cst_ibs_cbs"));reforma.put("classificacaoTributaria",rs.getString("classificacao_tributaria"));reforma.put("codigoCreditoPresumido",rs.getString("codigo_credito_presumido"));reforma.put("zfmPeriodoApuracao",rs.getString("zfm_periodo_apuracao"));reforma.put("zfmClassificacaoApropriacao",rs.getString("zfm_classificacao_apropriacao"));reforma.put("cstRegular",rs.getString("cst_regular"));reforma.put("classificacaoRegular",rs.getString("classificacao_regular"));reforma.put("ajustePeriodoApuracao",rs.getString("ajuste_periodo_apuracao"));reforma.put("valores",valores);
            itens.stream().filter(item->((Number)item.get("id")).longValue()==idItem).findFirst().ifPresent(item->{Map<String,Object> fiscais=(Map<String,Object>)item.get("fiscais");fiscais.put("reformaTributaria",reforma);});
        },id);
        return compra;
    }

    @PostMapping("/{id}/itens")
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_compra_adicionar_compras')")
    public Map<String,Object> adicionarItem(@PathVariable Long id, @RequestParam Long empresaId,
                                             @Valid @RequestBody ItemCompraRequest req) {
        validarCompraAberta(id, empresaId);
        if (req.quantidade().signum() <= 0 || req.valorUnitario().signum() < 0 || valor(req.desconto()).signum() < 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Informe quantidade maior que zero e valores não negativos.");
        validarTributosItem(req.fiscais());
        Map<String,Object> produto = jdbc.query("""
            SELECT p.id,p.nome,p.codigo_barras,p.codigo_fabricante,p.ncm,p.unidade_medida_id,p.marca,um.sigla
            FROM produtos p LEFT JOIN unidades_medida um ON um.id=p.unidade_medida_id
            WHERE p.id=? AND p.empresa_id=? AND p.ativo=true AND p.tipo_produto='INSUMO'
            """,rs->rs.next()?Map.of("id",rs.getLong("id"),"nome",rs.getString("nome"),
                "barras",Objects.toString(rs.getString("codigo_barras"),""),"fabricante",Objects.toString(rs.getString("marca"),""),
                "codigoFornecedor",Objects.toString(rs.getString("codigo_fabricante"),""),"ncm",Objects.toString(rs.getString("ncm"),""),
                "unidade",Objects.toString(rs.getString("sigla"),"")):null,req.produtoId(),empresaId);
        if (produto == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Insumo não encontrado ou inativo nesta empresa.");
        BigDecimal desconto=valor(req.desconto());
        BigDecimal valorBruto=req.quantidade().multiply(req.valorUnitario());
        if(desconto.compareTo(valorBruto)>0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"O desconto não pode exceder o valor bruto do item.");
        BigDecimal total=valorBruto.subtract(desconto);
        String fabricante=padrao(req.fabricante(),Objects.toString(produto.get("fabricante"),""));
        String ncm=padrao(req.ncm(),Objects.toString(produto.get("ncm"),""));
        String cfop=padrao(req.cfop(),"");
        Long itemId=jdbc.queryForObject("""
            INSERT INTO itens_lancamento_compra(lancamento_id,produto_id,numero_os,codigo_produto_fornecedor,codigo_barras,
              descricao,ncm,cfop,unidade,quantidade,valor_unitario,desconto,valor_total,fabricante)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id
            """,Long.class,id,req.produtoId(),req.numeroOs(),produto.get("codigoFornecedor"),produto.get("barras"),produto.get("nome"),
            ncm,cfop,produto.get("unidade"),req.quantidade(),req.valorUnitario(),desconto,total,fabricante);
        salvarTributosItem(itemId,req.fiscais());
        recalcularTotalCompra(id);
        return Map.of("id",itemId,"produtoId",req.produtoId(),"descricao",produto.get("nome"),"quantidade",req.quantidade(),
            "valorUnitario",req.valorUnitario(),"desconto",desconto,"valorTotal",total);
    }

    private void salvarTributosItem(Long id,DadosFiscaisItemCompra f) {
        if(f==null)return;
        jdbc.update("""
            UPDATE itens_lancamento_compra SET regime_tributario=?,cst_icms=?,origem_icms=?,modalidade_bc_icms=?,
              reducao_bc_icms=?,base_calculo_icms=?,aliquota_icms=?,valor_icms=?,base_calculo_fcp=?,aliquota_fcp=?,
              valor_fcp=?,valor_icms_desonerado=?,motivo_desoneracao_icms=?,modalidade_bc_icms_st=?,mva_icms_st=?,
              reducao_bc_icms_st=?,base_calculo_fcp_st=?,aliquota_fcp_st=?,valor_fcp_st=?,base_icms_st_retido=?,
              valor_icms_st_retido=?,cst_ipi=?,aliquota_ipi=?,base_calculo_ipi=?,valor_ipi=?,
              cst_pis=?,tipo_calculo_pis=?,aliquota_pis=?,base_calculo_pis=?,valor_unidade_pis=?,valor_total_pis=?,
              tipo_calculo_pis_st=?,aliquota_pis_st=?,base_calculo_pis_st=?,valor_unidade_pis_st=?,valor_total_pis_st=?,
              cst_cofins=?,tipo_calculo_cofins=?,aliquota_cofins=?,base_calculo_cofins=?,valor_unidade_cofins=?,valor_total_cofins=?,
              tipo_calculo_cofins_st=?,aliquota_cofins_st=?,base_calculo_cofins_st=?,valor_unidade_cofins_st=?,valor_total_cofins_st=?,
              aliquota_icms_fcp_interestadual=?,base_icms_interestadual=?,aliquota_icms_uf_destino=?,aliquota_icms_interestadual=?,
              percentual_partilha_icms=?,valor_icms_destinatario=?,valor_icms_remetente=?,valor_icms_fcp_interestadual=? WHERE id=?
            """,f.regimeTributario(),f.cstIcms(),f.origemIcms(),f.modalidadeBcIcms(),f.reducaoBcIcms(),
            f.baseCalculoIcms(),f.aliquotaIcms(),f.valorIcms(),f.baseCalculoFcp(),f.aliquotaFcp(),f.valorFcp(),
            f.valorIcmsDesonerado(),f.motivoDesoneracaoIcms(),f.modalidadeBcIcmsSt(),f.mvaIcmsSt(),
            f.reducaoBcIcmsSt(),f.baseCalculoFcpSt(),f.aliquotaFcpSt(),f.valorFcpSt(),f.baseIcmsStRetido(),
            f.valorIcmsStRetido(),f.cstIpi(),f.aliquotaIpi(),f.baseCalculoIpi(),f.valorIpi(),
            f.cstPis(),f.tipoCalculoPis(),f.aliquotaPis(),f.baseCalculoPis(),f.valorUnidadePis(),f.valorTotalPis(),
            f.tipoCalculoPisSt(),f.aliquotaPisSt(),f.baseCalculoPisSt(),f.valorUnidadePisSt(),f.valorTotalPisSt(),
            f.cstCofins(),f.tipoCalculoCofins(),f.aliquotaCofins(),f.baseCalculoCofins(),f.valorUnidadeCofins(),f.valorTotalCofins(),
            f.tipoCalculoCofinsSt(),f.aliquotaCofinsSt(),f.baseCalculoCofinsSt(),f.valorUnidadeCofinsSt(),f.valorTotalCofinsSt(),
            f.aliquotaIcmsFcpInterestadual(),f.baseIcmsInterestadual(),f.aliquotaIcmsUfDestino(),f.aliquotaIcmsInterestadual(),
            f.percentualPartilhaIcms(),f.valorIcmsDestinatario(),f.valorIcmsRemetente(),f.valorIcmsFcpInterestadual(),id);
        salvarReformaTributaria(id,f.reformaTributaria());
    }

    private void salvarReformaTributaria(Long itemId,DadosReformaTributariaCompra dados) {
        if(dados==null)return;
        Map<String,BigDecimal> valores=dados.valores()==null?Map.of():dados.valores();
        if(valores.keySet().stream().anyMatch(chave->!COLUNAS_TRIBUTOS_REFORMA.containsKey(chave)))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Foi informado um campo de IBS/CBS desconhecido.");
        if(valores.values().stream().filter(Objects::nonNull).anyMatch(valor->valor.signum()<0))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Os valores de IBS/CBS e II não podem ser negativos.");
        List<String> colunas=new ArrayList<>(COLUNAS_TRIBUTOS_REFORMA.values());
        List<Object> parametros=new ArrayList<>();parametros.add(itemId);parametros.add(dados.cstIbsCbs());parametros.add(dados.classificacaoTributaria());
        parametros.add(dados.codigoCreditoPresumido());parametros.add(dados.zfmPeriodoApuracao());parametros.add(dados.zfmClassificacaoApropriacao());
        parametros.add(dados.cstRegular());parametros.add(dados.classificacaoRegular());parametros.add(dados.ajustePeriodoApuracao());
        colunas.forEach(coluna->{String chave=COLUNAS_TRIBUTOS_REFORMA.entrySet().stream().filter(e->e.getValue().equals(coluna)).map(Map.Entry::getKey).findFirst().orElseThrow();parametros.add(valores.get(chave));});
        List<String> todas=new ArrayList<>(List.of("item_compra_id","cst_ibs_cbs","classificacao_tributaria","codigo_credito_presumido","zfm_periodo_apuracao","zfm_classificacao_apropriacao","cst_regular","classificacao_regular","ajuste_periodo_apuracao"));todas.addAll(colunas);
        String placeholders=String.join(",",Collections.nCopies(todas.size(),"?"));
        String atualizacao=String.join(",",todas.subList(1,todas.size()).stream().map(coluna->coluna+"=EXCLUDED."+coluna).toList());
        jdbc.update("INSERT INTO tributos_reforma_item_compra("+String.join(",",todas)+") VALUES("+placeholders+") ON CONFLICT(item_compra_id) DO UPDATE SET "+atualizacao+", atualizado_em=CURRENT_TIMESTAMP",parametros.toArray());
    }

    private void validarTributosItem(DadosFiscaisItemCompra f) {
        if (f == null) return;
        BigDecimal[] valores = {f.reducaoBcIcms(),f.baseCalculoIcms(),f.aliquotaIcms(),f.valorIcms(),
            f.baseCalculoFcp(),f.aliquotaFcp(),f.valorFcp(),f.valorIcmsDesonerado(),f.mvaIcmsSt(),
            f.reducaoBcIcmsSt(),f.baseCalculoFcpSt(),f.aliquotaFcpSt(),f.valorFcpSt(),
            f.baseIcmsStRetido(),f.valorIcmsStRetido(),f.aliquotaIpi(),f.baseCalculoIpi(),f.valorIpi(),
            f.aliquotaPis(),f.baseCalculoPis(),f.valorUnidadePis(),f.valorTotalPis(),f.aliquotaPisSt(),f.baseCalculoPisSt(),
            f.valorUnidadePisSt(),f.valorTotalPisSt(),f.aliquotaCofins(),f.baseCalculoCofins(),f.valorUnidadeCofins(),
            f.valorTotalCofins(),f.aliquotaCofinsSt(),f.baseCalculoCofinsSt(),f.valorUnidadeCofinsSt(),f.valorTotalCofinsSt(),
            f.aliquotaIcmsFcpInterestadual(),f.baseIcmsInterestadual(),f.aliquotaIcmsUfDestino(),f.aliquotaIcmsInterestadual(),
            f.percentualPartilhaIcms(),f.valorIcmsDestinatario(),f.valorIcmsRemetente(),f.valorIcmsFcpInterestadual()};
        if (Arrays.stream(valores).filter(Objects::nonNull).anyMatch(v -> v.signum() < 0))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Os valores fiscais do item não podem ser negativos.");
    }

    @DeleteMapping("/{id}/itens/{itemId}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_compra_adicionar_compras')")
    public void removerItem(@PathVariable Long id,@PathVariable Long itemId,@RequestParam Long empresaId) {
        validarCompraAberta(id,empresaId);
        if(jdbc.update("DELETE FROM itens_lancamento_compra WHERE id=? AND lancamento_id=?",itemId,id)==0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Item não encontrado nesta compra.");
        recalcularTotalCompra(id);
    }

    @PostMapping("/{id}/autorizar")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_compra_adicionar_compras')")
    public void autorizar(@PathVariable Long id, @RequestParam Long empresaId, @RequestBody AutorizacaoCompraRequest request) {
        TenantAccess.require(empresaId);
        Map<String,Object> compra=jdbc.query("SELECT situacao FROM lancamentos_compra WHERE id=? AND empresa_id=? FOR UPDATE",rs->rs.next()?Map.of("situacao",rs.getString("situacao")):null,id,empresaId);
        if(compra==null)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Compra não encontrada nesta empresa.");
        if(!"ABERTA".equals(compra.get("situacao")))throw new ResponseStatusException(HttpStatus.CONFLICT,"Somente compras abertas podem ser autorizadas.");
        boolean atualizar=Boolean.TRUE.equals(request==null?null:request.atualizarPrecosItens());
        if(atualizar)jdbc.update("UPDATE produtos p SET preco_custo=i.valor_unitario,data_atualizacao=CURRENT_TIMESTAMP FROM itens_lancamento_compra i WHERE i.lancamento_id=? AND i.produto_id=p.id AND p.empresa_id=?",id,empresaId);
        jdbc.update("UPDATE lancamentos_compra SET situacao='AUTORIZADA',autorizada_em=CURRENT_TIMESTAMP,atualizar_preco_itens=?,atualizado_em=CURRENT_TIMESTAMP WHERE id=? AND empresa_id=?",atualizar,id,empresaId);
    }

    @GetMapping("/{id}/financeiro")
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_compra_visualizar_compras') or hasAuthority('perm_compra_adicionar_compras')")
    public Map<String,Object> obterFinanceiro(@PathVariable Long id,@RequestParam Long empresaId) {
        TenantAccess.require(empresaId);
        Map<String,Object> cabecalho=jdbc.query("SELECT f.* FROM financeiro_lancamento_compra f JOIN lancamentos_compra c ON c.id=f.lancamento_id WHERE f.lancamento_id=? AND f.empresa_id=? AND c.empresa_id=?",rs->{if(!rs.next())return null;Map<String,Object> m=new LinkedHashMap<>();m.put("planoContasId",rs.getLong("plano_contas_id"));m.put("centroCustoId",(Long)rs.getObject("centro_custo_id"));m.put("vencimentoPrimeiraParcela",rs.getDate("vencimento_primeira_parcela").toLocalDate());m.put("quantidadeParcelas",rs.getInt("quantidade_parcelas"));m.put("intervaloDias",rs.getInt("intervalo_dias"));return m;},id,empresaId,empresaId);
        if(cabecalho==null)return Map.of("financeiro",Map.of());
        Long financeiroId=jdbc.queryForObject("SELECT id FROM financeiro_lancamento_compra WHERE lancamento_id=? AND empresa_id=?",Long.class,id,empresaId);
        List<Map<String,Object>> parcelas=jdbc.query("SELECT p.sequencia,p.descricao,p.numero_documento,p.tipo_documento,p.conta_bancaria_id,p.vencimento,p.valor,p.conta_pagar_id FROM parcelas_lancamento_compra p WHERE p.financeiro_id=? ORDER BY p.sequencia",(rs,n)->{
            Map<String,Object> parcela=new LinkedHashMap<>();parcela.put("sequencia",rs.getInt("sequencia"));parcela.put("descricao",rs.getString("descricao"));parcela.put("numeroDocumento",rs.getString("numero_documento"));parcela.put("tipoDocumento",rs.getString("tipo_documento"));parcela.put("contaBancariaId",(Long)rs.getObject("conta_bancaria_id"));parcela.put("vencimento",rs.getDate("vencimento").toLocalDate());parcela.put("valor",rs.getBigDecimal("valor"));parcela.put("contaPagarId",(Long)rs.getObject("conta_pagar_id"));return parcela;
        },financeiroId);
        Map<String,Object> resultado=new LinkedHashMap<>(cabecalho);resultado.put("parcelas",parcelas);return Map.of("financeiro",resultado);
    }

    @PostMapping("/{id}/financeiro")
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_compra_adicionar_compras')")
    public Map<String,Object> gerarFinanceiro(@PathVariable Long id,@RequestParam Long empresaId,@Valid @RequestBody FinanceiroCompraRequest request) {
        TenantAccess.require(empresaId);
        Map<String,Object> compra=jdbc.query("SELECT situacao,fornecedor_id,data_emissao,data_lancamento,numero_documento,valor_total FROM lancamentos_compra WHERE id=? AND empresa_id=? FOR UPDATE",rs->{if(!rs.next())return null;Map<String,Object> m=new HashMap<>();m.put("situacao",rs.getString("situacao"));m.put("fornecedorId",(Long)rs.getObject("fornecedor_id"));m.put("dataEmissao",rs.getDate("data_emissao")==null?rs.getDate("data_lancamento").toLocalDate():rs.getDate("data_emissao").toLocalDate());m.put("numeroDocumento",rs.getString("numero_documento"));m.put("valorTotal",rs.getBigDecimal("valor_total"));return m;},id,empresaId);
        if(compra==null)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Compra não encontrada nesta empresa.");
        if(!"AUTORIZADA".equals(compra.get("situacao")))throw new ResponseStatusException(HttpStatus.CONFLICT,"Autorize a compra antes de gerar o financeiro.");
        if(jdbc.queryForObject("SELECT COUNT(*) FROM financeiro_lancamento_compra WHERE lancamento_id=?",Integer.class,id)>0)throw new ResponseStatusException(HttpStatus.CONFLICT,"O financeiro desta compra já foi gerado.");
        int quantidade=request.quantidadeParcelas();if(quantidade<1||quantidade>120||request.parcelas().size()!=quantidade)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"A quantidade de parcelas deve corresponder à lista informada e estar entre 1 e 120.");
        Integer plano=jdbc.query("SELECT COUNT(*) FROM fin_plano_contas WHERE id=? AND empresa_id=? AND ativo=true AND aceita_lancamento=true",rs->rs.next()?rs.getInt(1):0,request.planoContasId(),empresaId);if(plano==0)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Selecione um plano de contas ativo que aceite lançamentos nesta empresa.");
        if(request.centroCustoId()!=null&&jdbc.queryForObject("SELECT COUNT(*) FROM fin_centros_custo WHERE id=? AND empresa_id=? AND ativo=true",Integer.class,request.centroCustoId(),empresaId)==0)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"O centro de custo não pertence à empresa ou está inativo.");
        BigDecimal soma=BigDecimal.ZERO;for(ParcelaFinanceiraRequest parcela:request.parcelas()){
            if(parcela.valor().signum()<0)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"O valor das parcelas não pode ser negativo.");
            if(parcela.contaBancariaId()!=null&&jdbc.queryForObject("SELECT COUNT(*) FROM contas_bancarias WHERE id=? AND empresa_id=? AND ativo=true",Integer.class,parcela.contaBancariaId(),empresaId)==0)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Uma conta bancária selecionada está inativa ou pertence a outra empresa.");
            soma=soma.add(parcela.valor().setScale(2,java.math.RoundingMode.HALF_UP));
        }
        BigDecimal total=((BigDecimal)compra.get("valorTotal")).setScale(2,java.math.RoundingMode.HALF_UP);
        if(soma.compareTo(total)!=0)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"A soma das parcelas deve ser igual ao total da compra ("+total.toPlainString()+").");
        Integer intervalo=request.intervaloDias()==null?30:request.intervaloDias();if(intervalo<0)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"O intervalo entre parcelas não pode ser negativo.");
        Long financeiroId=jdbc.queryForObject("INSERT INTO financeiro_lancamento_compra(lancamento_id,empresa_id,plano_contas_id,centro_custo_id,vencimento_primeira_parcela,quantidade_parcelas,intervalo_dias) VALUES(?,?,?,?,?,?,?) RETURNING id",Long.class,id,empresaId,request.planoContasId(),request.centroCustoId(),Date.valueOf(request.vencimentoPrimeiraParcela()),quantidade,intervalo);
        List<Map<String,Object>> parcelasSalvas=new ArrayList<>();int sequencia=0;
        for(ParcelaFinanceiraRequest parcela:request.parcelas()){
            sequencia++;String numeroTitulo="COMPRA-"+id+"-"+sequencia;String numeroDocumento=padrao(parcela.numeroDocumento(),Objects.toString(compra.get("numeroDocumento"),numeroTitulo));
            Long contaPagarId=jdbc.queryForObject("INSERT INTO fin_contas_pagar(empresa_id,numero_titulo,fornecedor_id,tipo_titulo,categoria_despesa,descricao,numero_documento,data_emissao,data_vencimento,valor_nominal,valor_pago,valor_pendente,conta_bancaria_id,status,observacoes,plano_contas_id) VALUES(?,?,?,'COMPRA','Compra',?,?,?,?,?,0,?,?,'ABERTO',?,?) RETURNING id",Long.class,empresaId,numeroTitulo,compra.get("fornecedorId"),parcela.descricao(),numeroDocumento,Date.valueOf((LocalDate)compra.get("dataEmissao")),Date.valueOf(parcela.vencimento()),parcela.valor(),parcela.valor(),parcela.contaBancariaId(),"Parcela "+sequencia+" de "+quantidade+" do lançamento de compra "+id,request.planoContasId());
            jdbc.update("INSERT INTO parcelas_lancamento_compra(financeiro_id,sequencia,descricao,numero_documento,tipo_documento,conta_bancaria_id,vencimento,valor,conta_pagar_id) VALUES(?,?,?,?,?,?,?,?,?)",financeiroId,sequencia,parcela.descricao(),parcela.numeroDocumento(),parcela.tipoDocumento(),parcela.contaBancariaId(),Date.valueOf(parcela.vencimento()),parcela.valor(),contaPagarId);
            parcelasSalvas.add(Map.of("sequencia",sequencia,"descricao",parcela.descricao(),"numeroDocumento",Objects.toString(parcela.numeroDocumento(),""),"tipoDocumento",Objects.toString(parcela.tipoDocumento(),""),"contaBancariaId",parcela.contaBancariaId()==null?0:parcela.contaBancariaId(),"vencimento",parcela.vencimento(),"valor",parcela.valor(),"contaPagarId",contaPagarId));
        }
        Map<String,Object> resultado=new LinkedHashMap<>();resultado.put("planoContasId",request.planoContasId());resultado.put("centroCustoId",request.centroCustoId());resultado.put("vencimentoPrimeiraParcela",request.vencimentoPrimeiraParcela());resultado.put("quantidadeParcelas",quantidade);resultado.put("intervaloDias",intervalo);resultado.put("parcelas",parcelasSalvas);return Map.of("financeiro",resultado);
    }

    private void validarCompraAberta(Long id,Long empresaId) {
        TenantAccess.require(empresaId);
        Integer existe=jdbc.queryForObject("SELECT COUNT(*) FROM lancamentos_compra WHERE id=? AND empresa_id=? AND situacao='ABERTA'",Integer.class,id,empresaId);
        if(existe==null||existe==0)throw new ResponseStatusException(HttpStatus.CONFLICT,"Compra não encontrada ou não está aberta para edição.");
    }
    private void recalcularTotalCompra(Long id) {
        jdbc.update("""
            UPDATE lancamentos_compra SET valor_total=GREATEST(0,
            COALESCE((SELECT SUM(valor_total) FROM itens_lancamento_compra WHERE lancamento_id=?),0)+valor_frete+valor_despesas-valor_desconto),
            atualizado_em=CURRENT_TIMESTAMP WHERE id=?""",id,id);
    }

    @DeleteMapping("/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_compra_excluir_compras')")
    public void remover(@PathVariable Long id,@RequestParam Long empresaId) {
        TenantAccess.require(empresaId);
        int removidos=jdbc.update("DELETE FROM lancamentos_compra c WHERE c.id=? AND c.empresa_id=? AND (c.situacao='ABERTA' OR (c.situacao='AUTORIZADA' AND NOT EXISTS (SELECT 1 FROM financeiro_lancamento_compra f WHERE f.lancamento_id=c.id)))",id,empresaId);
        if(removidos==0) throw new ResponseStatusException(HttpStatus.CONFLICT,"A compra não existe, ou já possui financeiro gerado e não pode ser removida.");
    }

    private void validarEmpresa(Long id){TenantAccess.require(id);Integer n=jdbc.queryForObject("SELECT COUNT(*) FROM empresa WHERE id=?",Integer.class,id);if(n==null||n==0)throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Empresa não encontrada.");}
    private static BigDecimal valor(BigDecimal numero){return numero==null?BigDecimal.ZERO:numero;}
    private static String padrao(String valor,String padrao){return valor==null||valor.isBlank()?padrao:valor.trim();}
    private void validarFornecedor(Long empresaId,Long fornecedorId){if(fornecedorId==null)return;Integer n=jdbc.queryForObject("SELECT COUNT(*) FROM fornecedores WHERE id=? AND empresa_id=? AND ativo=true",Integer.class,fornecedorId,empresaId);if(n==null||n==0)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Fornecedor não encontrado ou inativo nesta empresa.");}
    private Long localizarFornecedor(Long empresaId,String cnpj){if(cnpj==null||cnpj.isBlank())return null;return jdbc.query("SELECT id FROM fornecedores WHERE empresa_id=? AND regexp_replace(COALESCE(cnpj,''),'[^0-9]','','g')=? ORDER BY id LIMIT 1",rs->rs.next()?rs.getLong(1):null,empresaId,cnpj);}
    private void salvarItens(Document doc,Long id){
        NodeList detalhes=doc.getElementsByTagNameNS("*","det");
        for(int n=0;n<detalhes.getLength();n++){
            Element det=(Element)detalhes.item(n); Element prod=filho(det,"prod"); if(prod==null)continue;
            String codigo=texto(prod,"cProd"),barras=texto(prod,"cEAN"),descricao=texto(prod,"xProd");
            BigDecimal quantidade=decimal(texto(prod,"qCom")),unitario=decimal(texto(prod,"vUnCom")),desconto=decimal(texto(prod,"vDesc"));
            BigDecimal valor=decimal(texto(prod,"vProd")).subtract(desconto).max(BigDecimal.ZERO);
            jdbc.update("""
                INSERT INTO itens_lancamento_compra(lancamento_id,codigo_produto_fornecedor,codigo_barras,descricao,ncm,cfop,unidade,quantidade,valor_unitario,desconto,valor_total)
                VALUES(?,?,?,?,?,?,?,?,?,?,?)
                """,id,codigo,"SEM GTIN".equalsIgnoreCase(barras)?null:barras,descricao==null?"Item sem descrição":descricao,texto(prod,"NCM"),texto(prod,"CFOP"),texto(prod,"uCom"),quantidade,unitario,desconto,valor);
        }
    }
    private static Element filho(Element pai,String nome){NodeList l=pai.getElementsByTagNameNS("*",nome);return l.getLength()==0?null:(Element)l.item(0);}
    private static String texto(Document doc,String nome){NodeList l=doc.getElementsByTagNameNS("*",nome);if(l.getLength()==0)return null;String v=l.item(0).getTextContent().trim();return v.isEmpty()?null:v;}
    private static String atributoPorNome(Document doc,String nome){NodeList notas=doc.getElementsByTagNameNS("*","infNFe");if(notas.getLength()==0)return null;Element nota=(Element)notas.item(0);String valor=nota.getAttribute(nome);return valor==null||valor.isBlank()?null:valor;}
    private static String texto(Element el,String nome){NodeList l=el.getElementsByTagNameNS("*",nome);if(l.getLength()==0)return null;String v=l.item(0).getTextContent().trim();return v.isEmpty()?null:v;}
    private static String textoPrimeiroEmissor(Document doc,String nome){NodeList emis=doc.getElementsByTagNameNS("*","emit");return emis.getLength()==0?null:texto((Element)emis.item(0),nome);}
    private static BigDecimal decimal(String v){if(v==null||v.isBlank())return BigDecimal.ZERO;try{return new BigDecimal(v.replace(',','.'));}catch(NumberFormatException e){return BigDecimal.ZERO;}}
    private static String digitos(String v){return v==null?null:v.replaceAll("\\D","");}
    private static LocalDate interpretarData(String v){try{return OffsetDateTime.parse(v).toLocalDate();}catch(Exception ignored){}try{return LocalDateTime.parse(v).toLocalDate();}catch(Exception ignored){}try{return LocalDate.parse(v.substring(0,10));}catch(Exception ignored){return null;}}
}
