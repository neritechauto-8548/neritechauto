package com.neritech.saas.ordemservico.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.ordemservico.domain.enums.TipoOS;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Calendar;
import java.util.List;
import java.util.Map;
import java.util.TimeZone;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class ConsultaOrdemServicoService {
    private static final String SITUACAO = """
            case when st.cancela_os then 'CANCELADA' when st.finaliza_os then 'FECHADA'
                 when os.aprovado_cliente then 'AUTORIZADA' else 'ABERTA' end
            """;
    private static final String CLIENTE = "coalesce(nullif(c.nome_fantasia,''), nullif(c.razao_social,''), c.nome_completo)";
    private static final String VEICULO = "nullif(concat_ws(' ', marca.nome, modelo.nome), '')";
    private static final String ORIGEM = """
            from ordens_servico os
            left join status_os st on st.id = os.status_id and st.empresa_id = os.empresa_id
            """;
    private static final String VINCULOS = """
            left join cliente c on c.id = os.cliente_id and c.empresa_id = os.empresa_id
            left join veiculos v on v.id = os.veiculo_id and v.empresa_id = os.empresa_id
            left join marcas_veiculos marca on marca.id = v.marca_id and marca.empresa_id = os.empresa_id
            left join modelos_veiculos modelo on modelo.id = v.modelo_id and modelo.empresa_id = os.empresa_id
            left join etiquetas_ordem_servico e on e.id = os.etiqueta_id and e.empresa_id = os.empresa_id
            """;
    private static final Map<String, String> ORDENACAO = Map.of(
            "numeroOS", "os.numero_os", "cliente", CLIENTE, "veiculo", "v.placa",
            "valorTotal", "os.valor_total", "situacao", SITUACAO, "tipo", "os.tipo_os",
            "status", "st.nome", "etiqueta", "e.descricao", "data", "data_referencia");

    private final NamedParameterJdbcTemplate jdbc;
    @Value("${spring.jpa.properties.hibernate.jdbc.time_zone:UTC}")
    private String fusoJdbc;

    public enum Situacao { ABERTA, AUTORIZADA, FECHADA, CANCELADA }

    public enum DataReferencia {
        ENTRADA("coalesce(os.data_abertura, os.data_cadastro)"),
        AUTORIZACAO("os.data_aprovacao_cliente"),
        PREVISAO_ENTREGA("os.data_promessa"),
        FECHAMENTO("os.data_fechamento"),
        ENTREGA("os.data_entrega");

        private final String coluna;

        DataReferencia(String coluna) {
            this.coluna = coluna;
        }
    }

    public record Filtro(@Size(max = 120) String busca, Situacao situacao, TipoOS tipo,
                         @Positive Long statusId, @Positive Long etiquetaId, DataReferencia dataReferencia,
                         @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
                         @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate) {
        public Filtro {
            if (dataReferencia == null) dataReferencia = DataReferencia.ENTRADA;
        }
    }

    public record Linha(long id, String numeroOS, String cliente, String placa, String veiculo, TipoOS tipo,
                        Situacao situacao, Long statusId, String status, Long etiquetaId, String etiqueta,
                        BigDecimal valorTotal, BigDecimal valorProdutos, BigDecimal valorServicos,
                        LocalDateTime entrada, LocalDateTime autorizacao, LocalDateTime previsao,
                        LocalDateTime fechamento, LocalDateTime entrega, LocalDateTime dataReferencia,
                        long versao) {}

    public record Opcao(long id, String nome) {}
    public record Opcoes(List<Opcao> status, List<Opcao> etiquetas) {}
    public record Indicador(LocalDate dia, Situacao situacao, long quantidade,
                            BigDecimal valorTotal, BigDecimal valorProdutos, BigDecimal valorServicos) {}

    public Page<Linha> consultar(Filtro filtro, Pageable pagina) {
        var args = new MapSqlParameterSource("empresa", TenantAccess.requireCurrent());
        String where = filtrar(filtro, args);
        String origem = ORIGEM + VINCULOS + where;
        var ordem = pagina.getSort().iterator();
        String ordenacao = "os.id desc";
        if (ordem.hasNext()) {
            var campo = ordem.next();
            String coluna = ORDENACAO.get(campo.getProperty());
            if (coluna == null || ordem.hasNext()) throw new IllegalArgumentException("Ordenação inválida para ordens de serviço.");
            ordenacao = coluna + (campo.isAscending() ? " asc" : " desc") + " nulls last, os.id desc";
        }
        int tamanho = Math.min(pagina.getPageSize(), 100);
        long total = jdbc.queryForObject("select count(*) " + origem, args, Long.class);
        args.addValue("limite", tamanho).addValue("inicio", (long) pagina.getPageNumber() * tamanho);
        String sql = """
                select os.id, os.numero_os, %s cliente, v.placa, %s veiculo, os.tipo_os, %s situacao,
                       st.id status_id, st.nome status, e.id etiqueta_id, e.descricao etiqueta, os.valor_total,
                       os.valor_produtos, os.valor_servicos, coalesce(os.data_abertura, os.data_cadastro) entrada,
                       os.data_aprovacao_cliente autorizacao, os.data_promessa previsao, os.data_fechamento fechamento,
                       os.data_entrega entrega, %s data_referencia, os.versao
                """.formatted(CLIENTE, VEICULO, SITUACAO, filtro.dataReferencia().coluna);
        List<Linha> linhas = jdbc.query(sql + origem + " order by " + ordenacao + " limit :limite offset :inicio", args,
                (rs, i) -> new Linha(rs.getLong("id"), rs.getString("numero_os"), rs.getString("cliente"),
                        rs.getString("placa"), rs.getString("veiculo"), TipoOS.valueOf(rs.getString("tipo_os")),
                        Situacao.valueOf(rs.getString("situacao")), rs.getObject("status_id", Long.class),
                        rs.getString("status"), rs.getObject("etiqueta_id", Long.class), rs.getString("etiqueta"),
                        rs.getBigDecimal("valor_total"), rs.getBigDecimal("valor_produtos"), rs.getBigDecimal("valor_servicos"),
                        lerData(rs, "entrada"), lerData(rs, "autorizacao"),
                        lerData(rs, "previsao"), lerData(rs, "fechamento"),
                        lerData(rs, "entrega"), lerData(rs, "data_referencia"),
                        rs.getLong("versao")));
        return new PageImpl<>(linhas, PageRequest.of(pagina.getPageNumber(), tamanho, pagina.getSort()), total);
    }

    public List<Indicador> indicadores(Filtro filtro) {
        if (filtro.de() == null || filtro.ate() == null) {
            throw new IllegalArgumentException("Informe as duas datas do período.");
        }
        var args = new MapSqlParameterSource("empresa", TenantAccess.requireCurrent());
        String where = filtrar(filtro, args);
        args.addValue("fusoJdbc", fusoJdbc).addValue("fusoServidor", ZoneId.systemDefault().getId());
        String sql = """
                select cast(((%s) at time zone :fusoJdbc) at time zone :fusoServidor as date) dia,
                       %s situacao, count(*) quantidade, sum(os.valor_total) total,
                       coalesce(sum(os.valor_produtos),0) produtos, coalesce(sum(os.valor_servicos),0) servicos
                """.formatted(filtro.dataReferencia().coluna, SITUACAO);
        return jdbc.query(sql + ORIGEM + VINCULOS + where + " group by 1, 2 order by 1, 2", args,
                (rs, i) -> new Indicador(rs.getObject("dia", LocalDate.class), Situacao.valueOf(rs.getString("situacao")),
                        rs.getLong("quantidade"), rs.getBigDecimal("total"), rs.getBigDecimal("produtos"),
                        rs.getBigDecimal("servicos")));
    }

    public Opcoes opcoes() {
        var args = Map.of("empresa", TenantAccess.requireCurrent());
        return new Opcoes(
                jdbc.query("select id, nome from status_os where empresa_id=:empresa and ativo order by ordem_exibicao, nome",
                        args, (rs, i) -> new Opcao(rs.getLong("id"), rs.getString("nome"))),
                jdbc.query("select id, descricao from etiquetas_ordem_servico where empresa_id=:empresa order by descricao, id",
                        args, (rs, i) -> new Opcao(rs.getLong("id"), rs.getString("descricao"))));
    }

    private String filtrar(Filtro filtro, MapSqlParameterSource args) {
        StringBuilder where = new StringBuilder(" where os.empresa_id = :empresa and os.tipo_os <> 'VENDA_PRODUTO'");
        if (filtro.situacao() != null) {
            where.append(" and (").append(SITUACAO).append(") = :situacao");
            args.addValue("situacao", filtro.situacao().name());
        }
        if (filtro.tipo() != null) {
            where.append(" and os.tipo_os = :tipo");
            args.addValue("tipo", filtro.tipo().name());
        }
        if (filtro.statusId() != null) {
            where.append(" and st.id = :status");
            args.addValue("status", filtro.statusId());
        }
        if (filtro.etiquetaId() != null) {
            where.append(" and e.id = :etiqueta");
            args.addValue("etiqueta", filtro.etiquetaId());
        }
        if (filtro.busca() != null && !filtro.busca().isBlank()) {
            where.append(" and (strpos(lower(concat_ws(' ', os.numero_os, ")
                    .append(CLIENTE).append(", v.placa, v.chassi, ").append(VEICULO)
                    .append(")), lower(:busca)) > 0)");
            args.addValue("busca", filtro.busca().strip());
        }
        LocalDate de = filtro.de();
        LocalDate ate = filtro.ate();
        if (de != null && ate != null && (de.isAfter(ate) || ate.isAfter(de.plusYears(1)))) {
            throw new IllegalArgumentException("Informe um período válido de até um ano.");
        }
        String data = filtro.dataReferencia().coluna;
        if (de != null) {
            where.append(" and ").append(data).append(" >= :de");
            args.addValue("de", inicioDiaNoBanco(de));
        }
        if (ate != null) {
            where.append(" and ").append(data).append(" < :ate");
            args.addValue("ate", inicioDiaNoBanco(ate.plusDays(1)));
        }
        return where.toString();
    }

    // As colunas timestamp sem fuso seguem a configuração JDBC que o Hibernate usa para gravar a OS.
    private LocalDateTime lerData(ResultSet rs, String coluna) throws SQLException {
        var data = rs.getTimestamp(coluna, Calendar.getInstance(TimeZone.getTimeZone(fusoJdbc)));
        return data == null ? null : data.toLocalDateTime();
    }

    private LocalDateTime inicioDiaNoBanco(LocalDate dia) {
        return dia.atStartOfDay(ZoneId.systemDefault()).withZoneSameInstant(ZoneId.of(fusoJdbc)).toLocalDateTime();
    }
}
