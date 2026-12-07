package com.neritech.saas.portalCliente.custodia;

import com.neritech.saas.portalCliente.auth.PortalEscopo;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class PortalCustodiaService {
    private final JdbcTemplate jdbc;
    private final JasperRelatorioService jasper;

    public PortalCustodiaService(JdbcTemplate jdbc, JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.jasper = jasper;
    }

    @Transactional(readOnly = true)
    public PortalHistoricoRecepcoesResposta listarRecepcoes(PortalEscopo escopo, long veiculoId) {
        List<PortalVeiculoCustodia> veiculos = jdbc.query("""
                select nullif(btrim(v.placa), '') as placa,
                       coalesce(nullif(btrim(v.marca_informada), ''), nullif(btrim(m.nome), '')) as marca,
                       coalesce(nullif(btrim(v.modelo_informado), ''), nullif(btrim(md.nome), '')) as modelo
                from public.veiculos v
                left join public.marcas_veiculos m on m.id=v.marca_id
                left join public.modelos_veiculos md on md.id=v.modelo_id and md.empresa_id=v.empresa_id
                where v.id=? and v.empresa_id=? and v.cliente_id=?
                """, (rs, row) -> new PortalVeiculoCustodia(rs.getString("placa"), rs.getString("marca"),
                rs.getString("modelo")), veiculoId, escopo.empresaId(), escopo.clienteId());
        PortalVeiculoCustodia veiculo = veiculos.stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Veículo não encontrado."));

        List<PortalRecepcaoResposta> recepcoes = jdbc.query("""
                select e.id as evento_id, e.data_cadastro as recebida_em
                from public.patio_atividade_eventos e
                join public.patio_atividades a
                  on a.id=e.atividade_id and a.empresa_id=e.empresa_id
                join public.veiculos v
                  on v.id=a.veiculo_id and v.empresa_id=a.empresa_id and v.cliente_id=a.cliente_id
                where e.empresa_id=? and a.cliente_id=? and v.id=? and e.tipo='RECEBIDA'
                order by e.data_cadastro desc,e.id desc
                limit 100
                """, (rs, row) -> new PortalRecepcaoResposta(Long.toString(rs.getLong("evento_id")),
                rs.getTimestamp("recebida_em").toLocalDateTime()),
                escopo.empresaId(), escopo.clienteId(), veiculoId);
        return new PortalHistoricoRecepcoesResposta(veiculo.placa(), veiculo.marca(), veiculo.modelo(), recepcoes);
    }

    @Transactional(readOnly = true)
    public PortalHistoricoEntregasResposta listarEntregas(PortalEscopo escopo, long veiculoId) {
        PortalVeiculoCustodia veiculo = jdbc.query("""
                select v.placa,
                       coalesce(nullif(btrim(v.marca_informada), ''), nullif(btrim(m.nome), '')) as marca,
                       coalesce(nullif(btrim(v.modelo_informado), ''), nullif(btrim(md.nome), '')) as modelo
                from public.veiculos v
                left join public.marcas_veiculos m on m.id=v.marca_id
                left join public.modelos_veiculos md on md.id=v.modelo_id and md.empresa_id=v.empresa_id
                where v.id=? and v.empresa_id=? and v.cliente_id=?
                """, (rs, row) -> new PortalVeiculoCustodia(rs.getString("placa"),
                rs.getString("marca"), rs.getString("modelo")), veiculoId, escopo.empresaId(), escopo.clienteId())
                .stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Veículo não encontrado."));

        List<PortalEntregaResposta> entregas = jdbc.query("""
                select e.id as evento_id, e.data_cadastro as entregue_em
                from public.patio_atividade_eventos e
                join public.patio_atividades a
                  on a.id=e.atividade_id and a.empresa_id=e.empresa_id
                join public.veiculos v
                  on v.id=a.veiculo_id and v.empresa_id=a.empresa_id and v.cliente_id=a.cliente_id
                left join public.ordens_servico os
                  on os.id=a.ordem_servico_id and os.empresa_id=a.empresa_id
                where e.empresa_id=? and a.cliente_id=? and v.id=? and e.tipo='ENTREGUE'
                  and a.estado='CONCLUIDA' and a.saida_real is not null
                  and (a.ordem_servico_id is null or os.data_entrega is not null)
                order by e.data_cadastro desc,e.id desc
                limit 100
                """, (rs, row) -> new PortalEntregaResposta(Long.toString(rs.getLong("evento_id")),
                rs.getTimestamp("entregue_em").toLocalDateTime()), escopo.empresaId(), escopo.clienteId(), veiculoId);
        return new PortalHistoricoEntregasResposta(veiculo.placa(), veiculo.marca(), veiculo.modelo(), entregas);
    }

    @Transactional(readOnly = true)
    public byte[] gerarComprovanteEntrada(PortalEscopo escopo, long veiculoId, long eventoId) {
        ComprovanteEntrada comprovante = jdbc.query("""
                select e.id as evento_id, e.data_cadastro as recebida_em,
                       nullif(btrim(v.placa), '') as placa,
                       coalesce(nullif(btrim(v.marca_informada), ''), nullif(btrim(m.nome), ''), 'Não informada') as marca,
                       coalesce(nullif(btrim(v.modelo_informado), ''), nullif(btrim(md.nome), ''), 'Não informado') as modelo,
                       coalesce(nullif(btrim(emp.nome_fantasia), ''), nullif(btrim(emp.razao_social), ''), 'Oficina') as oficina
                from public.patio_atividade_eventos e
                join public.patio_atividades a
                  on a.id=e.atividade_id and a.empresa_id=e.empresa_id
                join public.veiculos v
                  on v.id=a.veiculo_id and v.empresa_id=a.empresa_id and v.cliente_id=a.cliente_id
                join public.empresa emp on emp.id=e.empresa_id
                left join public.marcas_veiculos m on m.id=v.marca_id
                left join public.modelos_veiculos md on md.id=v.modelo_id and md.empresa_id=v.empresa_id
                where e.id=? and e.empresa_id=? and a.cliente_id=? and v.id=? and e.tipo='RECEBIDA'
                """, (rs, row) -> new ComprovanteEntrada(rs.getLong("evento_id"),
                rs.getTimestamp("recebida_em").toLocalDateTime(), rs.getString("oficina"),
                rs.getString("placa"), rs.getString("marca"), rs.getString("modelo")),
                eventoId, escopo.empresaId(), escopo.clienteId(), veiculoId).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Comprovante de entrada não encontrado neste veículo."));

        DateTimeFormatter data = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm", Locale.forLanguageTag("pt-BR"));
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("OFICINA", comprovante.oficina());
        parametros.put("PLACA", comprovante.placa() == null ? "Não informada" : comprovante.placa());
        parametros.put("VEICULO", (comprovante.marca() + " " + comprovante.modelo()).trim());
        parametros.put("RECEBIDA_EM", data.format(comprovante.recebidaEm()));
        parametros.put("EVENTO_ID", Long.toString(comprovante.eventoId()));
        parametros.put(net.sf.jasperreports.engine.JRParameter.REPORT_LOCALE, Locale.forLanguageTag("pt-BR"));
        return jasper.gerarRelatorioPdf("portal_patio_comprovante_entrada", parametros, List.of(Map.of()));
    }

    @Transactional(readOnly = true)
    public byte[] gerarComprovanteEntrega(PortalEscopo escopo, long veiculoId, long eventoId) {
        ComprovanteEntrada comprovante = jdbc.query("""
                select e.id as evento_id, e.data_cadastro as entregue_em,
                       nullif(btrim(v.placa), '') as placa,
                       coalesce(nullif(btrim(v.marca_informada), ''), nullif(btrim(m.nome), ''), 'Não informada') as marca,
                       coalesce(nullif(btrim(v.modelo_informado), ''), nullif(btrim(md.nome), ''), 'Não informado') as modelo,
                       coalesce(nullif(btrim(emp.nome_fantasia), ''), nullif(btrim(emp.razao_social), ''), 'Oficina') as oficina
                from public.patio_atividade_eventos e
                join public.patio_atividades a
                  on a.id=e.atividade_id and a.empresa_id=e.empresa_id
                join public.veiculos v
                  on v.id=a.veiculo_id and v.empresa_id=a.empresa_id and v.cliente_id=a.cliente_id
                join public.empresa emp on emp.id=e.empresa_id
                left join public.marcas_veiculos m on m.id=v.marca_id
                left join public.modelos_veiculos md on md.id=v.modelo_id and md.empresa_id=v.empresa_id
                left join public.ordens_servico os
                  on os.id=a.ordem_servico_id and os.empresa_id=a.empresa_id
                where e.id=? and e.empresa_id=? and a.cliente_id=? and v.id=? and e.tipo='ENTREGUE'
                  and a.estado='CONCLUIDA' and a.saida_real is not null
                  and (a.ordem_servico_id is null or os.data_entrega is not null)
                """, (rs, row) -> new ComprovanteEntrada(rs.getLong("evento_id"),
                rs.getTimestamp("entregue_em").toLocalDateTime(), rs.getString("oficina"),
                rs.getString("placa"), rs.getString("marca"), rs.getString("modelo")),
                eventoId, escopo.empresaId(), escopo.clienteId(), veiculoId).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Comprovante de entrega não encontrado neste veículo."));

        DateTimeFormatter data = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm", Locale.forLanguageTag("pt-BR"));
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("OFICINA", comprovante.oficina());
        parametros.put("PLACA", comprovante.placa() == null ? "Não informada" : comprovante.placa());
        parametros.put("VEICULO", (comprovante.marca() + " " + comprovante.modelo()).trim());
        parametros.put("ENTREGUE_EM", data.format(comprovante.recebidaEm()));
        parametros.put("EVENTO_ID", Long.toString(comprovante.eventoId()));
        parametros.put(net.sf.jasperreports.engine.JRParameter.REPORT_LOCALE, Locale.forLanguageTag("pt-BR"));
        return jasper.gerarRelatorioPdf("portal_patio_comprovante_entrega", parametros, List.of(Map.of()));
    }

    private record PortalVeiculoCustodia(String placa, String marca, String modelo) {}

    private record ComprovanteEntrada(long eventoId, java.time.LocalDateTime recebidaEm, String oficina,
                                      String placa, String marca, String modelo) {}
}
