package com.neritech.saas.portalCliente.documento;

import com.neritech.saas.portalCliente.auth.PortalEscopo;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;

@Service
public class PortalDocumentoService {
    private static final int TAMANHO_MAXIMO = 50;
    private static final Set<String> TIPOS = Set.of(
            "ORCAMENTO_PUBLICADO", "COMPROVANTE_APROVACAO", "COMPROVANTE_ENTRADA", "COMPROVANTE_ENTREGA",
            "COMPROVANTE_PAGAMENTO");
    private static final ZoneId ZONA_NEGOCIO = ZoneId.of("America/Sao_Paulo");

    private static final String DOCUMENTOS = """
            WITH documentos AS (
                SELECT 'A-' || d.recibo::text AS id,
                       'COMPROVANTE_APROVACAO' AS tipo,
                       'Comprovante de aprovação do orçamento' AS nome,
                       r.snapshot->>'numero' AS numero,
                       p.veiculo_id::text AS veiculo_id,
                       COALESCE(NULLIF(BTRIM(r.snapshot->>'veiculo'), ''), 'Veículo') AS veiculo,
                       NULLIF(BTRIM(r.snapshot->>'placa'), '') AS placa,
                       d.decidido_em AT TIME ZONE 'America/Sao_Paulo' AS disponibilizado_em
                FROM public.propostas_orcamento_decisoes_portal d
                JOIN public.propostas_orcamento_revisoes r
                  ON r.id=d.revisao_id AND r.empresa_id=d.empresa_id
                JOIN public.propostas_orcamento p
                  ON p.id=d.proposta_id AND p.empresa_id=d.empresa_id
                 AND p.cliente_id=:clienteId AND p.veiculo_id IS NOT NULL
                JOIN public.veiculos v
                  ON v.id=p.veiculo_id AND v.empresa_id=p.empresa_id AND v.cliente_id=p.cliente_id
                WHERE d.empresa_id=:empresaId AND d.conta_portal_id=:contaId AND d.vinculo_id=:vinculoId

                UNION ALL

                SELECT 'V-' || d.revisao_id::text,
                       'ORCAMENTO_PUBLICADO', 'PDF do orçamento (versão ' || r.numero_revisao::text || ')',
                       r.snapshot->>'numero', p.veiculo_id::text,
                       COALESCE(NULLIF(BTRIM(r.snapshot->>'veiculo'), ''), 'Veículo'),
                       NULLIF(BTRIM(r.snapshot->>'placa'), ''), d.publicado_em
                FROM public.propostas_orcamento_documentos d
                JOIN public.propostas_orcamento_revisoes r
                  ON r.id=d.revisao_id AND r.proposta_id=d.proposta_id AND r.empresa_id=d.empresa_id
                JOIN public.propostas_orcamento p
                  ON p.id=d.proposta_id AND p.empresa_id=d.empresa_id
                 AND p.cliente_id=:clienteId AND p.veiculo_id IS NOT NULL
                JOIN public.veiculos v
                  ON v.id=p.veiculo_id AND v.empresa_id=p.empresa_id AND v.cliente_id=p.cliente_id
                WHERE d.empresa_id=:empresaId AND d.tipo='ORCAMENTO_PUBLICADO'

                UNION ALL

                SELECT 'R-' || v.id::text || '-' || e.id::text,
                       'COMPROVANTE_ENTRADA', 'Comprovante de entrada',
                       'Pátio ' || e.id::text, v.id::text,
                       CONCAT_WS(' ', COALESCE(NULLIF(BTRIM(v.marca_informada), ''), m.nome),
                                      COALESCE(NULLIF(BTRIM(v.modelo_informado), ''), md.nome)),
                       NULLIF(BTRIM(v.placa), ''), e.data_cadastro
                FROM public.patio_atividade_eventos e
                JOIN public.patio_atividades a ON a.id=e.atividade_id AND a.empresa_id=e.empresa_id
                JOIN public.veiculos v ON v.id=a.veiculo_id AND v.empresa_id=a.empresa_id
                    AND v.cliente_id=a.cliente_id
                LEFT JOIN public.marcas_veiculos m ON m.id=v.marca_id
                LEFT JOIN public.modelos_veiculos md ON md.id=v.modelo_id AND md.empresa_id=v.empresa_id
                WHERE e.empresa_id=:empresaId AND a.cliente_id=:clienteId AND e.tipo='RECEBIDA'

                UNION ALL

                SELECT 'E-' || v.id::text || '-' || e.id::text,
                       'COMPROVANTE_ENTREGA', 'Comprovante de entrega',
                       'Pátio ' || e.id::text, v.id::text,
                       CONCAT_WS(' ', COALESCE(NULLIF(BTRIM(v.marca_informada), ''), m.nome),
                                      COALESCE(NULLIF(BTRIM(v.modelo_informado), ''), md.nome)),
                       NULLIF(BTRIM(v.placa), ''), e.data_cadastro
                FROM public.patio_atividade_eventos e
                JOIN public.patio_atividades a ON a.id=e.atividade_id AND a.empresa_id=e.empresa_id
                JOIN public.veiculos v ON v.id=a.veiculo_id AND v.empresa_id=a.empresa_id
                    AND v.cliente_id=a.cliente_id
                LEFT JOIN public.ordens_servico os ON os.id=a.ordem_servico_id AND os.empresa_id=a.empresa_id
                LEFT JOIN public.marcas_veiculos m ON m.id=v.marca_id
                LEFT JOIN public.modelos_veiculos md ON md.id=v.modelo_id AND md.empresa_id=v.empresa_id
                WHERE e.empresa_id=:empresaId AND a.cliente_id=:clienteId AND e.tipo='ENTREGUE'
                  AND a.estado='CONCLUIDA' AND a.saida_real IS NOT NULL
                  AND (a.ordem_servico_id IS NULL OR os.data_entrega IS NOT NULL)

                UNION ALL

                SELECT 'P-' || pg.id::text,
                       'COMPROVANTE_PAGAMENTO', 'Comprovante de pagamento',
                       pg.numero_pagamento, v.id::text,
                       CASE WHEN v.id IS NULL THEN NULL ELSE CONCAT_WS(' ',
                           COALESCE(NULLIF(BTRIM(v.marca_informada), ''), m.nome),
                           COALESCE(NULLIF(BTRIM(v.modelo_informado), ''), md.nome)) END,
                       NULLIF(BTRIM(v.placa), ''), pg.data_pagamento
                FROM public.fin_pagamentos pg
                JOIN public.cliente c ON c.id=pg.cliente_id AND c.empresa_id=pg.empresa_id
                LEFT JOIN public.ordens_servico os
                  ON os.id=pg.ordem_servico_id AND os.empresa_id=pg.empresa_id AND os.cliente_id=pg.cliente_id
                LEFT JOIN public.veiculos v
                  ON v.id=os.veiculo_id AND v.empresa_id=pg.empresa_id AND v.cliente_id=pg.cliente_id
                LEFT JOIN public.marcas_veiculos m ON m.id=v.marca_id
                LEFT JOIN public.modelos_veiculos md ON md.id=v.modelo_id AND md.empresa_id=v.empresa_id
                WHERE pg.empresa_id=:empresaId AND pg.cliente_id=:clienteId
                  AND pg.status='CONFIRMADO' AND pg.data_pagamento IS NOT NULL
            ), filtrados AS (
                SELECT *, CONCAT_WS(' ', nome, numero, veiculo, placa, tipo) AS busca
                FROM documentos
                WHERE (CAST(:tipo AS text) IS NULL OR tipo=:tipo)
                  AND (CAST(:veiculoId AS text) IS NULL OR veiculo_id=:veiculoId)
                  AND (CAST(:dataDe AS date) IS NULL OR disponibilizado_em::date >= :dataDe)
                  AND (CAST(:dataAte AS date) IS NULL OR disponibilizado_em::date <= :dataAte)
                  AND (:busca='' OR CONCAT_WS(' ', nome, numero, veiculo, placa, tipo) ILIKE '%' || :busca || '%')
            )
            """;

    private final NamedParameterJdbcTemplate jdbc;
    private final JasperRelatorioService jasper;

    public PortalDocumentoService(NamedParameterJdbcTemplate jdbc, JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.jasper = jasper;
    }

    @Transactional(readOnly = true)
    public PortalDocumentosPaginaResposta listar(PortalEscopo escopo, PortalPrincipal principal,
                                                  int page, int size, String veiculoId, String tipo,
                                                  LocalDate dataDe, LocalDate dataAte, String busca) {
        if (page < 0 || size < 1 || size > TAMANHO_MAXIMO) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parâmetros de paginação inválidos.");
        }
        String tipoNormalizado = tipo == null || tipo.isBlank() ? null : tipo.trim().toUpperCase(java.util.Locale.ROOT);
        if (tipoNormalizado != null && !TIPOS.contains(tipoNormalizado)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "O tipo de documento informado não é válido.");
        }
        if (dataDe != null && dataAte != null && dataDe.isAfter(dataAte)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "O período informado é inválido.");
        }
        String termo = busca == null ? "" : busca.trim();
        if (termo.length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca excede 100 caracteres.");
        }
        long offset;
        try {
            offset = Math.multiplyExact((long) page, size);
        } catch (ArithmeticException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Página fora do limite permitido.");
        }
        MapSqlParameterSource parametros = new MapSqlParameterSource()
                .addValue("empresaId", escopo.empresaId())
                .addValue("clienteId", escopo.clienteId())
                .addValue("contaId", principal.contaId())
                .addValue("vinculoId", escopo.vinculoId())
                .addValue("tipo", tipoNormalizado)
                .addValue("veiculoId", veiculoId)
                .addValue("dataDe", dataDe)
                .addValue("dataAte", dataAte)
                .addValue("busca", termo);
        Long total = jdbc.queryForObject(DOCUMENTOS + " SELECT COUNT(*) FROM filtrados", parametros, Long.class);
        List<PortalDocumentoResumoResposta> items = jdbc.query(DOCUMENTOS + """
                        SELECT id,tipo,nome,numero,veiculo_id,veiculo,placa,disponibilizado_em
                        FROM filtrados
                        ORDER BY disponibilizado_em DESC,id DESC
                        LIMIT :size OFFSET :offset
                        """, parametros.addValue("size", size).addValue("offset", offset), (rs, row) -> {
            LocalDateTime momento = rs.getObject("disponibilizado_em", LocalDateTime.class);
            if (momento == null) throw new IllegalStateException("Documento sem data de disponibilização.");
            return new PortalDocumentoResumoResposta(rs.getString("id"), rs.getString("tipo"),
                    rs.getString("nome"), rs.getString("numero"), rs.getString("veiculo_id"),
                    rs.getString("veiculo"), rs.getString("placa"), momento.atZone(ZONA_NEGOCIO).toInstant(), "PDF");
        });
        return new PortalDocumentosPaginaResposta(items, page, size, total == null ? 0 : total);
    }

    @Transactional(readOnly = true)
    public byte[] pdfVersaoPublicada(PortalEscopo escopo, long revisaoId) {
        return jdbc.query("""
                SELECT d.conteudo
                FROM public.propostas_orcamento_documentos d
                JOIN public.propostas_orcamento p
                  ON p.id=d.proposta_id AND p.empresa_id=d.empresa_id AND p.cliente_id=:clienteId
                JOIN public.propostas_orcamento_revisoes r
                  ON r.id=d.revisao_id AND r.proposta_id=d.proposta_id AND r.empresa_id=d.empresa_id
                JOIN public.veiculos v
                  ON v.id=p.veiculo_id AND v.empresa_id=p.empresa_id AND v.cliente_id=p.cliente_id
                WHERE d.revisao_id=:revisaoId AND d.empresa_id=:empresaId AND d.tipo='ORCAMENTO_PUBLICADO'
                """, new MapSqlParameterSource()
                .addValue("clienteId", escopo.clienteId())
                .addValue("revisaoId", revisaoId)
                .addValue("empresaId", escopo.empresaId()),
                (rs, row) -> rs.getBytes("conteudo")).stream().findFirst().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Documento não encontrado neste vínculo."));
    }

    @Transactional(readOnly = true)
    public byte[] comprovantePagamento(PortalEscopo escopo, long pagamentoId) {
        ComprovantePagamento comprovante = jdbc.query("""
                SELECT pg.id, pg.numero_pagamento, pg.data_pagamento, pg.valor_pago,
                       COALESCE(NULLIF(BTRIM(fp.nome), ''), 'Não informado') AS forma_pagamento,
                       COALESCE(NULLIF(BTRIM(emp.nome_fantasia), ''), NULLIF(BTRIM(emp.razao_social), ''), 'Oficina') AS oficina,
                       COALESCE(NULLIF(BTRIM(c.nome_completo), ''), NULLIF(BTRIM(c.razao_social), ''), 'Cliente') AS cliente,
                       COALESCE(NULLIF(BTRIM(c.cpf), ''), NULLIF(BTRIM(c.cnpj), ''), '') AS documento,
                       os.numero_os,
                       CASE WHEN v.id IS NULL THEN NULL ELSE CONCAT_WS(' ',
                           COALESCE(NULLIF(BTRIM(v.marca_informada), ''), m.nome),
                           COALESCE(NULLIF(BTRIM(v.modelo_informado), ''), md.nome)) END AS veiculo,
                       NULLIF(BTRIM(v.placa), '') AS placa
                FROM public.fin_pagamentos pg
                JOIN public.cliente c ON c.id=pg.cliente_id AND c.empresa_id=pg.empresa_id
                JOIN public.empresa emp ON emp.id=pg.empresa_id
                JOIN public.fin_formas_pagamento fp ON fp.id=pg.forma_pagamento_id AND fp.empresa_id=pg.empresa_id
                LEFT JOIN public.ordens_servico os
                  ON os.id=pg.ordem_servico_id AND os.empresa_id=pg.empresa_id AND os.cliente_id=pg.cliente_id
                LEFT JOIN public.veiculos v
                  ON v.id=os.veiculo_id AND v.empresa_id=pg.empresa_id AND v.cliente_id=pg.cliente_id
                LEFT JOIN public.marcas_veiculos m ON m.id=v.marca_id
                LEFT JOIN public.modelos_veiculos md ON md.id=v.modelo_id AND md.empresa_id=v.empresa_id
                WHERE pg.id=:pagamentoId AND pg.empresa_id=:empresaId AND pg.cliente_id=:clienteId
                  AND pg.status='CONFIRMADO' AND pg.data_pagamento IS NOT NULL
                """, new MapSqlParameterSource().addValue("pagamentoId", pagamentoId)
                .addValue("empresaId", escopo.empresaId()).addValue("clienteId", escopo.clienteId()), (rs, row) ->
                new ComprovantePagamento(rs.getLong("id"), rs.getString("numero_pagamento"),
                        rs.getObject("data_pagamento", LocalDateTime.class), rs.getBigDecimal("valor_pago"),
                        rs.getString("forma_pagamento"), rs.getString("oficina"), rs.getString("cliente"),
                        rs.getString("documento"), rs.getString("numero_os"), rs.getString("veiculo"),
                        rs.getString("placa"))).stream().findFirst().orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Comprovante de pagamento não encontrado neste vínculo."));

        var data = java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm", java.util.Locale.forLanguageTag("pt-BR"));
        var moeda = java.text.NumberFormat.getCurrencyInstance(java.util.Locale.forLanguageTag("pt-BR"));
        var parametros = new java.util.HashMap<String, Object>();
        parametros.put("OFICINA", comprovante.oficina());
        parametros.put("CLIENTE", comprovante.cliente());
        parametros.put("DOCUMENTO", comprovante.documento());
        parametros.put("PAGAMENTO", comprovante.numero());
        parametros.put("DATA_PAGAMENTO", data.format(comprovante.dataPagamento()));
        parametros.put("FORMA_PAGAMENTO", comprovante.formaPagamento());
        parametros.put("VALOR", moeda.format(comprovante.valorPago())
                .replace("\u00A0", " ").replace("\u202F", " "));
        parametros.put("ORDEM_SERVICO", comprovante.numeroOs() == null ? "Não vinculada" : comprovante.numeroOs());
        parametros.put("VEICULO", comprovante.veiculo() == null ? "Não informado" : comprovante.veiculo());
        parametros.put("PLACA", comprovante.placa() == null ? "Não informada" : comprovante.placa());
        parametros.put(net.sf.jasperreports.engine.JRParameter.REPORT_LOCALE,
                java.util.Locale.forLanguageTag("pt-BR"));
        return jasper.gerarRelatorioPdf("portal_comprovante_pagamento", parametros, List.of(java.util.Map.of()));
    }

    private record ComprovantePagamento(long id, String numero, LocalDateTime dataPagamento,
                                        java.math.BigDecimal valorPago, String formaPagamento, String oficina,
                                        String cliente, String documento, String numeroOs, String veiculo, String placa) {}

    public static boolean tipoValido(String tipo) {
        return TIPOS.contains(tipo);
    }
}
