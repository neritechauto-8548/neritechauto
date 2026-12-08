package com.neritech.saas.ordemservico.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.ordemservico.domain.*;
import com.neritech.saas.ordemservico.dto.*;
import com.neritech.saas.ordemservico.repository.PropostaOrcamentoRepository;
import com.neritech.saas.ordemservico.repository.OrdemServicoRepository;
import com.neritech.saas.ordemservico.domain.enums.MetodoAprovacao;
import com.neritech.saas.ordemservico.domain.enums.TipoOS;
import com.neritech.saas.cliente.repository.ClienteRepository;
import com.neritech.saas.veiculo.repository.VeiculoRepository;
import com.neritech.saas.produtoServico.repository.ServicoRepository;
import com.neritech.saas.produtoServico.repository.ProdutoRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.Map;
import java.util.LinkedHashMap;
import java.text.NumberFormat;
import java.util.Locale;
import java.time.format.DateTimeFormatter;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.empresa.service.PoliticasGeraisService;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import com.neritech.saas.util.DocumentoValidator;
import com.neritech.saas.portalCliente.notificacao.PortalNotificacoesService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;
@Service @Transactional
public class PropostaOrcamentoService {
    private final PropostaOrcamentoRepository propostas;
    private final ClienteRepository clientes;
    private final VeiculoRepository veiculos;
    private final ServicoRepository servicos;
    private final ProdutoRepository produtos;
    private final OrdemServicoService ordens;
    private final ItemOSServicoService itensServicoOS;
    private final ItemOSProdutoService itensProdutoOS;
    private final OrdemServicoRepository ordensRepositorio;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;
    private final PoliticasGeraisService politicasEmpresa;
    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;
    private final PortalNotificacoesService notificacoesPortal;
    private final SecureRandom aleatorio = new SecureRandom();

    public PropostaOrcamentoService(PropostaOrcamentoRepository propostas, ClienteRepository clientes,
            VeiculoRepository veiculos, ServicoRepository servicos, ProdutoRepository produtos,
            OrdemServicoService ordens, ItemOSServicoService itensServicoOS, ItemOSProdutoService itensProdutoOS,
            OrdemServicoRepository ordensRepositorio, EmpresaRepository empresas, JasperRelatorioService jasper,
            PoliticasGeraisService politicasEmpresa, JdbcTemplate jdbc, ObjectMapper objectMapper,
            PortalNotificacoesService notificacoesPortal) {
        this.propostas = propostas; this.clientes = clientes; this.veiculos = veiculos;
        this.servicos = servicos; this.produtos = produtos;
        this.ordens = ordens; this.itensServicoOS = itensServicoOS; this.itensProdutoOS = itensProdutoOS;
        this.ordensRepositorio = ordensRepositorio;
        this.empresas = empresas; this.jasper = jasper;
        this.politicasEmpresa = politicasEmpresa;
        this.jdbc = jdbc; this.objectMapper = objectMapper; this.notificacoesPortal = notificacoesPortal;
    }

    public PropostaOrcamentoResponse criar(PropostaOrcamentoRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        var cliente = clientes.findByIdAndEmpresaId(request.clienteId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Cliente não encontrado nesta empresa."));
        var veiculo = veiculos.findByIdAndEmpresaId(request.veiculoId(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Veículo não encontrado nesta empresa."));
        if (!cliente.getId().equals(veiculo.getCliente().getId())) throw new IllegalArgumentException("O veículo não pertence ao cliente selecionado.");
        var p = new PropostaOrcamento();
        p.setEmpresaId(empresaId); p.setCliente(cliente); p.setVeiculo(veiculo);
        p.setNumeroProposta("ORC-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase());
        p.setProblemaRelatado(normalizarProblema(request.problemaRelatado()));
        return resposta(propostas.save(p));
    }

    @Transactional(readOnly = true)
    public Page<PropostaOrcamentoResponse> listar(Pageable pageable, String busca, String status) {
        // Use empty strings for optional filters: PostgreSQL otherwise infers a null
        // JPQL parameter used by lower()/concat() as bytea and rejects the query.
        String termo = busca == null || busca.isBlank() ? "" : busca.trim();
        String filtroStatus = status == null || status.isBlank() ? "" : status.trim().toUpperCase();
        return propostas.pesquisar(TenantAccess.requireCurrent(), filtroStatus, LocalDateTime.now(), termo, pageable)
                .map(this::resposta);
    }

    public PropostaOrcamentoResponse atualizarProblema(Long id, String problemaRelatado) {
        var p = propostaParaEdicao(id); exigirRascunho(p);
        p.setProblemaRelatado(problemaRelatado == null || problemaRelatado.isBlank() ? null : problemaRelatado.trim());
        return resposta(propostas.save(p));
    }

    @Transactional(readOnly = true)
    public PropostaOrcamentoResponse obter(Long id) { return resposta(proposta(id)); }

    public PropostaOrcamentoResponse adicionarItem(Long id, ItemPropostaRequest request) {
        var p = propostaParaEdicao(id); exigirRascunho(p);
        if (request.tempoPrevistoMinutos() != null && request.tempoPrevistoMinutos() < 0) {
            throw new IllegalArgumentException("O tempo previsto não pode ser negativo.");
        }
        if (request.itemPaiId() != null && !"PECA".equals(request.tipoItem())) {
            throw new IllegalArgumentException("Somente uma peça pode ser associada a um serviço.");
        }
        ItemPropostaOrcamento item = new ItemPropostaOrcamento();
        item.setProposta(p); item.setTipoItem(request.tipoItem()); item.setQuantidade(request.quantidade());
        item.setDescontoPercentual(nuloZero(request.descontoPercentual())); item.setDescontoValor(nuloZero(request.descontoValor()));
        item.setTemporario(request.temporario()); item.setOrdem(p.getItens().size());
        if (request.temporario()) {
            if (request.servicoId() != null || request.produtoId() != null) throw new IllegalArgumentException("Itens digitados não podem declarar vínculo de catálogo.");
            if (request.descricao() == null || request.descricao().isBlank()) throw new IllegalArgumentException("Informe a descrição do item temporário.");
            item.setDescricao(request.descricao().trim()); item.setValorUnitario(nuloZero(request.valorUnitario()));
        } else if ("SERVICO".equals(request.tipoItem())) {
            if (request.servicoId() == null || request.produtoId() != null) throw new IllegalArgumentException("Selecione um serviço válido do catálogo.");
            var servico = servicos.findByIdAndEmpresaId(request.servicoId(), p.getEmpresaId())
                    .orElseThrow(() -> new EntityNotFoundException("Serviço não encontrado no catálogo da empresa."));
            if (!Boolean.TRUE.equals(servico.getAtivo())) {
                throw new IllegalArgumentException("O serviço selecionado está inativo.");
            }
            item.setServico(servico); item.setDescricao(servico.getNome()); item.setValorUnitario(servico.getPrecoBase());
            item.setTempoPrevistoMinutos(request.tempoPrevistoMinutos() == null
                    ? servico.getTempoPrevistoHoras().multiply(new BigDecimal("60")).setScale(0, RoundingMode.CEILING).intValue()
                    : request.tempoPrevistoMinutos());
        } else {
            if (request.produtoId() == null || request.servicoId() != null) throw new IllegalArgumentException("Selecione uma peça válida do catálogo.");
            var produto = produtos.findByIdAndEmpresaId(request.produtoId(), p.getEmpresaId())
                    .orElseThrow(() -> new EntityNotFoundException("Peça não encontrada no catálogo da empresa."));
            if (!Boolean.TRUE.equals(produto.getAtivo()) || !"PECA".equals(produto.getTipoProduto())) {
                throw new IllegalArgumentException("O produto selecionado não é uma peça ativa do catálogo.");
            }
            item.setProduto(produto); item.setDescricao(produto.getNome()); item.setValorUnitario(produto.getPrecoVenda());
        }
        if (request.itemPaiId() != null) {
            var pai = p.getItens().stream().filter(i -> i.getId().equals(request.itemPaiId())).findFirst()
                    .orElseThrow(() -> new EntityNotFoundException("Serviço associado não encontrado nesta proposta."));
            if (!"SERVICO".equals(pai.getTipoItem())) throw new IllegalArgumentException("A peça deve ser associada a um serviço.");
            item.setItemPai(pai);
        }
        recalcularItem(item); p.getItens().add(item); recalcular(p);
        return resposta(propostas.save(p));
    }

    public PropostaOrcamentoResponse excluir(Long id) {
        var p = propostaParaEdicao(id);
        if (!"RASCUNHO".equals(p.getStatus())) {
            throw new IllegalStateException("Uma proposta publicada não pode ser excluída; cancele ou revise a proposta.");
        }
        propostas.delete(p); return resposta(p);
    }

    public PropostaOrcamentoResponse excluirItem(Long id, Long itemId) {
        var p = propostaParaEdicao(id); exigirRascunho(p);
        var item = p.getItens().stream().filter(i -> itemId.equals(i.getId())).findFirst()
                .orElseThrow(() -> new EntityNotFoundException("Item não encontrado nesta proposta."));
        if ("SERVICO".equals(item.getTipoItem()) && p.getItens().stream().anyMatch(i -> i.getItemPai() != null && itemId.equals(i.getItemPai().getId())))
            throw new IllegalStateException("Remova primeiro as peças vinculadas a este serviço.");
        p.getItens().remove(item); recalcular(p);
        return resposta(propostas.save(p));
    }

    public PropostaOrcamentoResponse atualizarItem(Long id, Long itemId, AtualizarItemPropostaRequest request) {
        var p = propostaParaEdicao(id); exigirRascunho(p);
        if (request.tempoPrevistoMinutos() != null && request.tempoPrevistoMinutos() < 0) {
            throw new IllegalArgumentException("O tempo previsto não pode ser negativo.");
        }
        var item = p.getItens().stream().filter(i -> itemId.equals(i.getId())).findFirst()
                .orElseThrow(() -> new EntityNotFoundException("Item não encontrado nesta proposta."));
        item.setQuantidade(request.quantidade());
        item.setDescontoPercentual(nuloZero(request.descontoPercentual()));
        item.setDescontoValor(nuloZero(request.descontoValor()));
        if (request.tempoPrevistoMinutos() != null && "SERVICO".equals(item.getTipoItem())) {
            if (request.tempoPrevistoMinutos() < 0) throw new IllegalArgumentException("O tempo previsto não pode ser negativo.");
            item.setTempoPrevistoMinutos(request.tempoPrevistoMinutos());
        }
        if ("PECA".equals(item.getTipoItem())) {
            if (request.itemPaiId() == null) item.setItemPai(null);
            else {
                var pai = p.getItens().stream().filter(i -> request.itemPaiId().equals(i.getId())).findFirst()
                        .orElseThrow(() -> new EntityNotFoundException("Serviço associado não encontrado nesta proposta."));
                if (!"SERVICO".equals(pai.getTipoItem())) throw new IllegalArgumentException("A peça deve ser associada a um serviço.");
                item.setItemPai(pai);
            }
        }
        recalcularItem(item); recalcular(p);
        return resposta(propostas.save(p));
    }

    public String enviar(Long id) {
        var p = propostaParaEdicao(id); exigirRascunho(p);
        if (p.getItens().isEmpty()) throw new IllegalArgumentException("Adicione ao menos um serviço ou peça antes de enviar.");
        byte[] bytes = new byte[32]; aleatorio.nextBytes(bytes);
        String token = HexFormat.of().formatHex(bytes);
        LocalDateTime enviadoEm = LocalDateTime.now();
        p.setTokenClienteHash(hash(token));
        p.setTokenExpiraEm(enviadoEm.plusDays(politicasEmpresa.prazoPadraoOrcamentoDias()));
        p.setDataEnvio(enviadoEm);
        p.setStatus("ENVIADO");
        int revisao = Math.addExact(p.getRevisaoAtual(), 1);
        p.setRevisaoAtual(revisao);
        propostas.saveAndFlush(p);
        registrarSnapshot(p, revisao, enviadoEm);
        notificacoesPortal.registrarEventoOperacional(p.getEmpresaId(), p.getCliente().getId(), "ORCAMENTO",
                "ORCAMENTO_PUBLICADO:" + p.getId() + ":" + revisao,
                "Novo orçamento disponível", "A oficina publicou um orçamento para seu veículo. "
                        + "Acesse o Portal para revisar os detalhes.",
                "ORCAMENTO", Long.toString(p.getId()));
        return token;
    }

    public PropostaOrcamentoResponse iniciarRevisao(Long id) {
        var p = propostaParaEdicao(id);
        if ("EM_REVISAO".equals(p.getStatus())) return resposta(p);
        if (p.getRevisaoAtual() < 1 || p.getOrdemServico() != null
                || !List.of("ENVIADO", "EXPIRADO", "APROVADO", "REJEITADO").contains(p.getStatus())) {
            throw new IllegalStateException("Somente uma proposta publicada e ainda sem ordem de serviço pode ser revisada.");
        }
        p.setStatus("EM_REVISAO");
        p.setTokenClienteHash(null);
        p.setTokenExpiraEm(null);
        p.setDataResposta(null);
        p.setAprovadoPorCliente(null);
        p.setDocumentoCliente(null);
        p.setIpResposta(null);
        p.getItens().forEach(item -> {
            item.setRespostaCliente("PENDENTE");
            item.setMotivoRejeicao(null);
        });
        return resposta(propostas.save(p));
    }

    private void registrarSnapshot(PropostaOrcamento proposta, int revisao, LocalDateTime publicadoEm) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("numero", proposta.getNumeroProposta());
        snapshot.put("numeroRevisao", revisao);
        snapshot.put("clienteNome", proposta.getCliente().getNomeCompleto());
        snapshot.put("problemaRelatado", proposta.getProblemaRelatado());
        snapshot.put("totalServicos", proposta.getTotalServicos());
        snapshot.put("totalPecas", proposta.getTotalPecas());
        snapshot.put("totalDesconto", proposta.getTotalDesconto());
        snapshot.put("valorTotal", proposta.getValorTotal());
        snapshot.put("emitidoEm", publicadoEm);
        snapshot.put("validoAte", proposta.getTokenExpiraEm());
        snapshot.put("condicoesPagamento", null);
        String oficina = jdbc.queryForObject("""
                SELECT COALESCE(NULLIF(BTRIM(nome_fantasia), ''), NULLIF(BTRIM(razao_social), ''), 'Oficina')
                FROM public.empresa WHERE id = ?
                """, String.class, proposta.getEmpresaId());
        snapshot.put("oficina", oficina);
        String cnpjOficina = empresas.findById(proposta.getEmpresaId()).map(empresa -> empresa.getCnpj()).orElse(null);
        snapshot.put("oficinaCnpj", cnpjOficina);
        snapshot.put("emitidoEmPdf", publicadoEm.format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")));
        String marca = proposta.getVeiculo().getMarca() == null ? proposta.getVeiculo().getMarcaInformada()
                : proposta.getVeiculo().getMarca().getNome();
        String modelo = proposta.getVeiculo().getModelo() == null ? proposta.getVeiculo().getModeloInformado()
                : proposta.getVeiculo().getModelo().getNome();
        String placa = proposta.getVeiculo().getPlaca();
        snapshot.put("placa", placa == null || placa.isBlank() ? null : placa.trim());
        snapshot.put("veiculo", java.util.stream.Stream.of(marca, modelo, proposta.getVeiculo().getVersaoInformada())
                .filter(valor -> valor != null && !valor.isBlank()).map(String::trim)
                .collect(java.util.stream.Collectors.joining(" ")));
        List<Map<String, Object>> itens = proposta.getItens().stream().map(item -> {
            Map<String, Object> registro = new LinkedHashMap<>();
            registro.put("id", item.getId().toString());
            registro.put("itemPaiId", item.getItemPai() == null ? null : item.getItemPai().getId().toString());
            registro.put("tipo", item.getTipoItem());
            registro.put("descricao", item.getDescricao());
            registro.put("quantidade", item.getQuantidade());
            registro.put("valorUnitario", item.getValorUnitario());
            registro.put("descontoPercentual", item.getDescontoPercentual());
            registro.put("descontoValor", item.getDescontoValor());
            registro.put("valorTotal", item.getValorFinal());
            registro.put("tempoPrevistoMinutos", item.getTempoPrevistoMinutos());
            registro.put("ordem", item.getOrdem());
            return registro;
        }).toList();
        snapshot.put("itens", itens);
        final String json;
        try {
            json = objectMapper.writeValueAsString(snapshot);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Não foi possível preservar a revisão publicada do orçamento.", e);
        }
        jdbc.update("""
                INSERT INTO public.propostas_orcamento_revisoes
                    (proposta_id, empresa_id, numero_revisao, publicado_em, expira_em, snapshot)
                VALUES (?, ?, ?, ?, ?, CAST(? AS jsonb))
                """, proposta.getId(), proposta.getEmpresaId(), revisao, publicadoEm,
                proposta.getTokenExpiraEm(), json);
        long revisaoId = jdbc.queryForObject("""
                SELECT id FROM public.propostas_orcamento_revisoes
                WHERE proposta_id = ? AND numero_revisao = ?
                """, Long.class, proposta.getId(), revisao);
        String jsonCanonico = jdbc.queryForObject("""
                SELECT snapshot::text FROM public.propostas_orcamento_revisoes WHERE id = ?
                """, String.class, revisaoId);
        jdbc.update("UPDATE public.propostas_orcamento_revisoes SET snapshot_sha256 = ? WHERE id = ?",
                hash(jsonCanonico), revisaoId);
        try {
            JsonNode snapshotPersistido = objectMapper.readTree(jsonCanonico);
            byte[] pdf = gerarPdfSnapshot(snapshotPersistido);
            String nomeArquivo = "orcamento-" + snapshotPersistido.path("numero").asText()
                    + "-revisao-" + revisao + ".pdf";
            jdbc.update("""
                    INSERT INTO public.propostas_orcamento_documentos
                        (revisao_id, proposta_id, empresa_id, tipo, nome_arquivo, mime_type,
                         tamanho_bytes, sha256, conteudo, publicado_em)
                    VALUES (?, ?, ?, 'ORCAMENTO_PUBLICADO', ?, 'application/pdf', ?, ?, ?, ?)
                    """, revisaoId, proposta.getId(), proposta.getEmpresaId(), nomeArquivo,
                    (long) pdf.length, hashBytes(pdf), pdf, publicadoEm);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Não foi possível ler o snapshot do PDF publicado.", e);
        }
    }

    private byte[] gerarPdfSnapshot(JsonNode snapshot) {
        NumberFormat moeda = NumberFormat.getCurrencyInstance(new Locale("pt", "BR"));
        Map<String, Object> parametros = new java.util.HashMap<>();
        parametros.put("empresaNome", snapshot.path("oficina").asText("Oficina"));
        parametros.put("empresaCnpj", snapshot.path("oficinaCnpj").asText(""));
        parametros.put("numeroProposta", snapshot.path("numero").asText());
        parametros.put("emitidoEm", snapshot.path("emitidoEmPdf").asText());
        parametros.put("clienteNome", snapshot.path("clienteNome").asText());
        parametros.put("veiculo", snapshot.path("veiculo").asText());
        parametros.put("placa", snapshot.path("placa").asText(""));
        parametros.put("problema", snapshot.path("problemaRelatado").asText(""));
        parametros.put("totalServicos", moeda.format(decimal(snapshot, "totalServicos")));
        parametros.put("totalPecas", moeda.format(decimal(snapshot, "totalPecas")));
        parametros.put("totalDesconto", moeda.format(decimal(snapshot, "totalDesconto")));
        parametros.put("totalGeral", moeda.format(decimal(snapshot, "valorTotal")));

        List<JsonNode> itens = new ArrayList<>();
        snapshot.path("itens").forEach(itens::add);
        List<Map<String, Object>> linhas = new ArrayList<>();
        List<JsonNode> servicosSnapshot = itens.stream()
                .filter(item -> "SERVICO".equals(item.path("tipo").asText())).toList();
        for (JsonNode servico : servicosSnapshot) {
            String servicoId = servico.path("id").asText();
            linhas.add(linhaPdf("SERVICO_TITULO", servico.path("descricao").asText(), "", "", ""));
            linhas.add(linhaPdf("ROTULO", "", "MÃO DE OBRA", "", ""));
            linhas.add(linhaPdf("ITEM", "", "", "Valor da mão de obra", moeda.format(decimal(servico, "valorTotal"))));
            List<JsonNode> pecas = itens.stream().filter(item -> "PECA".equals(item.path("tipo").asText())
                    && servicoId.equals(item.path("itemPaiId").asText())).toList();
            if (!pecas.isEmpty()) {
                linhas.add(linhaPdf("ROTULO", "", "PEÇAS", "", ""));
                for (JsonNode peca : pecas) {
                    String quantidade = decimal(peca, "quantidade").stripTrailingZeros().toPlainString();
                    linhas.add(linhaPdf("ITEM", "", "", quantidade + "x " + peca.path("descricao").asText(),
                            moeda.format(decimal(peca, "valorTotal"))));
                }
                BigDecimal subtotalPecas = pecas.stream().map(item -> decimal(item, "valorTotal"))
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
                linhas.add(linhaPdf("SUBTOTAL", "", "", "Subtotal peças", moeda.format(subtotalPecas)));
            }
            BigDecimal totalServico = decimal(servico, "valorTotal").add(pecas.stream()
                    .map(item -> decimal(item, "valorTotal")).reduce(BigDecimal.ZERO, BigDecimal::add));
            linhas.add(linhaPdf("TOTAL_SERVICO", "", "", "Total do serviço", moeda.format(totalServico)));
        }
        List<JsonNode> pecasAvulsas = itens.stream().filter(item -> "PECA".equals(item.path("tipo").asText())
                && (item.path("itemPaiId").isMissingNode() || item.path("itemPaiId").isNull()
                || item.path("itemPaiId").asText().isBlank())).toList();
        if (!pecasAvulsas.isEmpty()) {
            linhas.add(linhaPdf("OUTRAS_PECAS", "Outras peças", "", "", ""));
            for (JsonNode peca : pecasAvulsas) {
                String quantidade = decimal(peca, "quantidade").stripTrailingZeros().toPlainString();
                linhas.add(linhaPdf("ITEM", "", "", quantidade + "x " + peca.path("descricao").asText(),
                        moeda.format(decimal(peca, "valorTotal"))));
            }
            BigDecimal subtotal = pecasAvulsas.stream().map(item -> decimal(item, "valorTotal"))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            linhas.add(linhaPdf("SUBTOTAL", "", "", "Subtotal peças", moeda.format(subtotal)));
        }
        parametros.put(net.sf.jasperreports.engine.JRParameter.REPORT_LOCALE, new Locale("pt", "BR"));
        return jasper.gerarRelatorioPdf("proposta_orcamento", parametros, linhas);
    }

    private BigDecimal decimal(JsonNode objeto, String campo) {
        JsonNode valor = objeto.path(campo);
        return valor.isNumber() ? valor.decimalValue() : BigDecimal.ZERO;
    }

    private String hashBytes(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    public PropostaOrcamentoResponse finalizar(Long id, FinalizarPropostaOrcamentoRequest request) {
        Long empresaId = TenantAccess.requireCurrent();
        var p = propostas.buscarParaConversao(id, empresaId)
                .orElseThrow(() -> new EntityNotFoundException("Proposta não encontrada nesta empresa."));
        // A proposta é a chave natural da conversão: replay retorna o mesmo resultado e não cria
        // uma segunda OS, mesmo que o cliente repita a chamada após perder a primeira resposta.
        if (p.getOrdemServico() != null) return resposta(p);
        if (!"APROVADO".equals(p.getStatus())) throw new IllegalStateException("A proposta precisa ter resposta do cliente antes de gerar a OS.");
        if (request.previsaoSaida().isBefore(request.dataEntrada())) throw new IllegalArgumentException("A previsão de saída não pode ser anterior à entrada.");
        var aprovados = p.getItens().stream().filter(i -> "APROVADO".equals(i.getRespostaCliente())).toList();
        BigDecimal servicosValor = aprovados.stream().filter(i -> "SERVICO".equals(i.getTipoItem())).map(ItemPropostaOrcamento::getValorFinal).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal pecasValor = aprovados.stream().filter(i -> "PECA".equals(i.getTipoItem())).map(ItemPropostaOrcamento::getValorFinal).reduce(BigDecimal.ZERO, BigDecimal::add);
        String numeroOS = "OS-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();
        String autorizacao = request.autorizacaoComplementar() == null || request.autorizacaoComplementar().isBlank() ? null : request.autorizacaoComplementar().trim();
        var os = ordens.create(new OrdemServicoRequest(empresaId, numeroOS, p.getCliente().getId(), p.getVeiculo().getId(), null,
                TipoOS.MANUTENCAO, null, request.dataEntrada().atStartOfDay(), request.previsaoSaida().atStartOfDay(),
                request.quilometragemEntrada(), request.nivelCombustivelEntrada(), null, null, null, p.getProblemaRelatado(), null, null,
                autorizacao == null ? "Autorização do cliente registrada na proposta " + p.getNumeroProposta() : autorizacao,
                null, servicosValor, pecasValor, BigDecimal.ZERO, BigDecimal.ZERO, servicosValor.add(pecasValor), null, null,
                null, false, null, null));
        ordens.autorizar(os.id(), MetodoAprovacao.APP, os.versao());
        var entidadeOS = ordensRepositorio.findByIdAndEmpresaId(os.id(), empresaId)
                .orElseThrow(() -> new EntityNotFoundException("A Ordem de Serviço criada não foi localizada."));
        int ordem = 0;
        for (var item : aprovados) {
            BigDecimal bruto = item.getValorUnitario().multiply(item.getQuantidade());
            if ("SERVICO".equals(item.getTipoItem())) {
                itensServicoOS.create(new ItemOSServicoRequest(os.id(), item.getServico() == null ? null : item.getServico().getId(), item.getDescricao(),
                        item.getQuantidade(), item.getValorUnitario(), bruto, item.getDescontoPercentual(), item.getDescontoValor(), item.getValorFinal(),
                        null, item.getTempoPrevistoMinutos(), null, null, "Aprovado pelo cliente na proposta " + p.getNumeroProposta(), true, null, ordem++));
            } else {
                itensProdutoOS.create(new ItemOSProdutoRequest(os.id(), item.getProduto() == null ? null : item.getProduto().getId(), item.getDescricao(),
                        item.getQuantidade(), item.getValorUnitario(), bruto, item.getDescontoPercentual(), item.getDescontoValor(), item.getValorFinal(),
                        null, null, null, null, null, null, "Aprovado pelo cliente na proposta " + p.getNumeroProposta(), true));
            }
        }
        p.setOrdemServico(entidadeOS);
        return resposta(propostas.save(p));
    }

    @Transactional(readOnly = true)
    public byte[] gerarPdf(Long id) {
        var p = proposta(id);
        Long empresaId = TenantAccess.requireCurrent();
        var empresa = empresas.findById(empresaId).orElseThrow(() -> new EntityNotFoundException("Empresa autenticada não encontrada."));
        NumberFormat moeda = NumberFormat.getCurrencyInstance(new Locale("pt", "BR"));
        Map<String, Object> parametros = new java.util.HashMap<>();
        parametros.put("empresaNome", java.util.Objects.toString(empresa.getNomeFantasia(), java.util.Objects.toString(empresa.getRazaoSocial(), "Empresa")));
        parametros.put("empresaCnpj", java.util.Objects.toString(empresa.getCnpj(), ""));
        parametros.put("numeroProposta", p.getNumeroProposta());
        parametros.put("emitidoEm", (p.getDataCadastro() == null ? LocalDateTime.now() : p.getDataCadastro()).format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")));
        parametros.put("clienteNome", p.getCliente().getNomeCompleto());
        parametros.put("veiculo", java.util.stream.Stream.of(p.getVeiculo().getMarca() == null ? null : p.getVeiculo().getMarca().getNome(), p.getVeiculo().getModelo() == null ? null : p.getVeiculo().getModelo().getNome()).filter(java.util.Objects::nonNull).collect(java.util.stream.Collectors.joining(" ")));
        parametros.put("placa", p.getVeiculo().getPlaca()); parametros.put("problema", java.util.Objects.toString(p.getProblemaRelatado(), ""));
        parametros.put("totalServicos", moeda.format(p.getTotalServicos())); parametros.put("totalPecas", moeda.format(p.getTotalPecas()));
        parametros.put("totalDesconto", moeda.format(p.getTotalDesconto())); parametros.put("totalGeral", moeda.format(p.getValorTotal()));
        var linhas = new java.util.ArrayList<Map<String, Object>>();
        var servicosProposta = p.getItens().stream().filter(i -> "SERVICO".equals(i.getTipoItem())).toList();
        for (var servico : servicosProposta) {
            linhas.add(linhaPdf("SERVICO_TITULO", servico.getDescricao(), "", "", ""));
            linhas.add(linhaPdf("ROTULO", "", "MÃO DE OBRA", "", ""));
            linhas.add(linhaPdf("ITEM", "", "", "Valor da mão de obra", moeda.format(servico.getValorFinal())));
            var pecasDoServico = p.getItens().stream().filter(i -> "PECA".equals(i.getTipoItem())
                    && i.getItemPai() != null && servico.getId().equals(i.getItemPai().getId())).toList();
            if (!pecasDoServico.isEmpty()) {
                linhas.add(linhaPdf("ROTULO", "", "PEÇAS", "", ""));
                for (var peca : pecasDoServico) linhas.add(linhaPdf("ITEM", "", "", quantidadePdf(peca) + "x " + peca.getDescricao(), moeda.format(peca.getValorFinal())));
                var subtotalPecasServico = pecasDoServico.stream().map(ItemPropostaOrcamento::getValorFinal).reduce(BigDecimal.ZERO, BigDecimal::add);
                linhas.add(linhaPdf("SUBTOTAL", "", "", "Subtotal peças", moeda.format(subtotalPecasServico)));
            }
            var totalServico = servico.getValorFinal().add(pecasDoServico.stream().map(ItemPropostaOrcamento::getValorFinal).reduce(BigDecimal.ZERO, BigDecimal::add));
            linhas.add(linhaPdf("TOTAL_SERVICO", "", "", "Total do serviço", moeda.format(totalServico)));
        }
        var pecasAvulsas = p.getItens().stream().filter(i -> "PECA".equals(i.getTipoItem()) && i.getItemPai() == null).toList();
        if (!pecasAvulsas.isEmpty()) {
            linhas.add(linhaPdf("OUTRAS_PECAS", "Outras peças", "", "", ""));
            for (var peca : pecasAvulsas) linhas.add(linhaPdf("ITEM", "", "", quantidadePdf(peca) + "x " + peca.getDescricao(), moeda.format(peca.getValorFinal())));
            var subtotalPecas = pecasAvulsas.stream().map(ItemPropostaOrcamento::getValorFinal).reduce(BigDecimal.ZERO, BigDecimal::add);
            linhas.add(linhaPdf("SUBTOTAL", "", "", "Subtotal peças", moeda.format(subtotalPecas)));
        }
        return jasper.gerarRelatorioPdf("proposta_orcamento", parametros, linhas);
    }

    private Map<String, Object> linhaPdf(String tipo, String cabecalho, String rotulo, String descricao, String valor) {
        return Map.of("tipoLinha", tipo, "cabecalho", cabecalho, "rotulo", rotulo, "descricao", descricao, "valor", valor);
    }

    private String quantidadePdf(ItemPropostaOrcamento item) {
        return item.getQuantidade().stripTrailingZeros().toPlainString();
    }

    @Transactional(readOnly = true)
    public PropostaOrcamentoResponse publico(String token) { return resposta(propostaPorToken(token)); }

    public PropostaOrcamentoResponse responder(String token, RespostaPropostaRequest request, String ip) {
        var p = propostas.buscarParaResposta(hash(token))
                .orElseThrow(() -> new EntityNotFoundException("Link da proposta inválido."));
        if (expiradoNoInstante(p.getTokenExpiraEm(), LocalDateTime.now())) {
            throw new IllegalStateException("O link da proposta expirou.");
        }
        if (!"ENVIADO".equals(p.getStatus())) throw new IllegalStateException("Esta proposta não está aguardando resposta.");
        associarTenantAteFimDaTransacao(p.getEmpresaId());
        String nomeCliente = request.nome().trim();
        String documentoCliente = request.documento().trim();
        if (!DocumentoValidator.isValidCpf(documentoCliente) && !DocumentoValidator.isValidCnpj(documentoCliente)) {
            throw new IllegalArgumentException("Informe um CPF ou CNPJ válido para registrar a resposta.");
        }
        var respostas = request.itens().stream().collect(java.util.stream.Collectors.toMap(RespostaPropostaRequest.ItemResposta::itemId, x -> x));
        if (request.itens().size() != p.getItens().size() || respostas.size() != p.getItens().size() || p.getItens().stream().anyMatch(i -> !respostas.containsKey(i.getId())))
            throw new IllegalArgumentException("A resposta deve incluir todos os itens da proposta.");
        for (var item : p.getItens()) {
            var r = respostas.get(item.getId());
            if (r.aprovado() && item.getItemPai() != null && !Boolean.TRUE.equals(respostas.get(item.getItemPai().getId()).aprovado()))
                throw new IllegalArgumentException("Uma peça só pode ser aprovada quando o serviço associado também for aprovado.");
        }
        for (var item : p.getItens()) { var r = respostas.get(item.getId()); item.setRespostaCliente(r.aprovado() ? "APROVADO" : "REJEITADO"); item.setMotivoRejeicao(r.aprovado() ? null : r.motivo()); }
        p.setStatus(p.getItens().stream().anyMatch(i -> "APROVADO".equals(i.getRespostaCliente())) ? "APROVADO" : "REJEITADO");
        p.setDataResposta(LocalDateTime.now()); p.setAprovadoPorCliente(nomeCliente);
        p.setDocumentoCliente(documentoCliente.replaceAll("[./\\-\\s]", "").toUpperCase(Locale.ROOT)); p.setIpResposta(ip);
        registrarRespostaPublica(p, nomeCliente, p.getDocumentoCliente(), ip, respostas);
        return resposta(propostas.save(p));
    }

    private PropostaOrcamento proposta(Long id) { return propostas.findByIdAndEmpresaId(id, TenantAccess.requireCurrent()).orElseThrow(() -> new EntityNotFoundException("Proposta não encontrada nesta empresa.")); }
    private PropostaOrcamento propostaParaEdicao(Long id) { return propostas.buscarParaEdicao(id, TenantAccess.requireCurrent()).orElseThrow(() -> new EntityNotFoundException("Proposta não encontrada nesta empresa.")); }
    private void exigirRascunho(PropostaOrcamento p) {
        if (!List.of("RASCUNHO", "EM_REVISAO").contains(p.getStatus())) {
            throw new IllegalStateException("Somente rascunhos ou propostas em revisão podem ser alterados.");
        }
    }
    private void registrarRespostaPublica(PropostaOrcamento proposta, String nome, String documento, String ip,
            Map<Long, RespostaPropostaRequest.ItemResposta> respostas) {
        Long revisaoId = jdbc.queryForObject("""
                SELECT id FROM public.propostas_orcamento_revisoes
                WHERE proposta_id = ? AND numero_revisao = ?
                """, Long.class, proposta.getId(), proposta.getRevisaoAtual());
        List<Map<String, Object>> itens = respostas.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(entry -> Map.<String, Object>of(
                        "itemId", entry.getKey().toString(),
                        "aprovado", entry.getValue().aprovado(),
                        "motivo", entry.getValue().motivo() == null ? "" : entry.getValue().motivo().trim()))
                .toList();
        long aprovados = respostas.values().stream().filter(RespostaPropostaRequest.ItemResposta::aprovado).count();
        String resultado = aprovados == 0 ? "REJEITADO"
                : aprovados == respostas.size() ? "APROVADO" : "PARCIALMENTE_APROVADO";
        try {
            String payload = objectMapper.writeValueAsString(Map.of("itens", itens));
            jdbc.update("""
                    INSERT INTO public.propostas_orcamento_respostas_publicas
                        (revisao_id, proposta_id, empresa_id, autor_nome, autor_documento, ip_resposta, resultado, payload)
                    VALUES (?, ?, ?, ?, ?, ?, ?, CAST(? AS jsonb))
                    """, revisaoId, proposta.getId(), proposta.getEmpresaId(), nome, documento, ip, resultado, payload);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Não foi possível preservar a resposta pública da revisão.", e);
        }
    }
    private void associarTenantAteFimDaTransacao(Long empresaId) {
        Long tenantAnterior = TenantContext.getCurrentTenant();
        if (tenantAnterior != null && !tenantAnterior.equals(empresaId)) {
            throw new IllegalStateException("O contexto atual não corresponde à empresa da proposta.");
        }
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            throw new IllegalStateException("A resposta pública exige uma transação ativa.");
        }
        TenantContext.setCurrentTenant(empresaId);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (tenantAnterior == null) TenantContext.clear();
                else TenantContext.setCurrentTenant(tenantAnterior);
            }
        });
    }

    private PropostaOrcamento propostaPorToken(String token) {
        var p = propostas.findByTokenClienteHash(hash(token)).orElseThrow(() -> new EntityNotFoundException("Link da proposta inválido."));
        if (expiradoNoInstante(p.getTokenExpiraEm(), LocalDateTime.now())) throw new IllegalStateException("O link da proposta expirou.");
        return p;
    }
    static boolean expiradoNoInstante(LocalDateTime expiraEm, LocalDateTime instante) {
        return expiraEm == null || !expiraEm.isAfter(instante);
    }
    private BigDecimal nuloZero(BigDecimal n) { return n == null ? BigDecimal.ZERO : n; }
    static void recalcularItem(ItemPropostaOrcamento i) {
        BigDecimal bruto = i.getValorUnitario().multiply(i.getQuantidade()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal descontoPercentual = bruto.multiply(i.getDescontoPercentual())
                .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        BigDecimal descontoFixo = i.getDescontoValor() == null ? BigDecimal.ZERO
                : i.getDescontoValor().setScale(2, RoundingMode.HALF_UP);
        BigDecimal desconto = descontoPercentual.add(descontoFixo).min(bruto).max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);
        i.setDescontoValor(desconto);
        i.setValorFinal(bruto.subtract(desconto).setScale(2, RoundingMode.HALF_UP));
    }
    private void recalcular(PropostaOrcamento p) {
        p.setTotalServicos(p.getItens().stream().filter(i -> "SERVICO".equals(i.getTipoItem()))
                .map(ItemPropostaOrcamento::getValorFinal).reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP));
        p.setTotalPecas(p.getItens().stream().filter(i -> "PECA".equals(i.getTipoItem()))
                .map(ItemPropostaOrcamento::getValorFinal).reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP));
        p.setTotalDesconto(p.getItens().stream().map(ItemPropostaOrcamento::getDescontoValor)
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP));
        p.setValorTotal(p.getTotalServicos().add(p.getTotalPecas()));
    }
    private String hash(String token) { try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8))); } catch (Exception e) { throw new IllegalStateException(e); } }
    private String normalizarProblema(String valor) { return valor == null || valor.isBlank() ? null : valor.trim(); }
    private PropostaOrcamentoResponse resposta(PropostaOrcamento p) {
        String veiculoNome = java.util.stream.Stream.of(p.getVeiculo().getMarca() == null ? null : p.getVeiculo().getMarca().getNome(), p.getVeiculo().getModelo() == null ? null : p.getVeiculo().getModelo().getNome()).filter(java.util.Objects::nonNull).collect(java.util.stream.Collectors.joining(" "));
        String empresaNome = empresas.findById(p.getEmpresaId()).map(e -> java.util.Objects.toString(e.getNomeFantasia(), java.util.Objects.toString(e.getRazaoSocial(), "Empresa"))).orElse("Empresa");
        List<PropostaOrcamentoResponse.Item> itens = p.getItens().stream().map(i -> new PropostaOrcamentoResponse.Item(i.getId(), i.getItemPai() == null ? null : i.getItemPai().getId(), i.getTipoItem(), i.getServico() == null ? null : i.getServico().getId(), i.getProduto() == null ? null : i.getProduto().getId(), i.getDescricao(), i.getQuantidade(), i.getValorUnitario(), i.getDescontoPercentual(), i.getDescontoValor(), i.getValorFinal(), i.getTempoPrevistoMinutos(), i.isTemporario(), i.getRespostaCliente(), i.getMotivoRejeicao())).toList();
        String status = "ENVIADO".equals(p.getStatus()) && expiradoNoInstante(p.getTokenExpiraEm(), LocalDateTime.now())
                ? "EXPIRADO" : p.getStatus();
        return new PropostaOrcamentoResponse(p.getId(), p.getNumeroProposta(), p.getCliente().getId(), p.getCliente().getNomeCompleto(), empresaNome, p.getVeiculo().getId(), p.getVeiculo().getPlaca(), veiculoNome, status, p.getRevisaoAtual(), p.getProblemaRelatado(), p.getTotalServicos(), p.getTotalPecas(), p.getTotalDesconto(), p.getValorTotal(), p.getDataCadastro(), p.getDataEnvio(), p.getDataResposta(), p.getOrdemServico() == null ? null : p.getOrdemServico().getId(), p.getOrdemServico() == null ? null : p.getOrdemServico().getNumeroOS(), itens);
    }
}
