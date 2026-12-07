package com.neritech.saas.portalCliente.custodia;

import com.neritech.saas.portalCliente.auth.PortalEscopo;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class PortalCustodiaService {
    private final JdbcTemplate jdbc;

    public PortalCustodiaService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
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
                select e.data_cadastro as recebida_em
                from public.patio_atividade_eventos e
                join public.patio_atividades a
                  on a.id=e.atividade_id and a.empresa_id=e.empresa_id
                join public.veiculos v
                  on v.id=a.veiculo_id and v.empresa_id=a.empresa_id and v.cliente_id=a.cliente_id
                where e.empresa_id=? and a.cliente_id=? and v.id=? and e.tipo='RECEBIDA'
                order by e.data_cadastro desc,e.id desc
                limit 100
                """, (rs, row) -> new PortalRecepcaoResposta(rs.getTimestamp("recebida_em").toLocalDateTime()),
                escopo.empresaId(), escopo.clienteId(), veiculoId);
        return new PortalHistoricoRecepcoesResposta(veiculo.placa(), veiculo.marca(), veiculo.modelo(), recepcoes);
    }

    private record PortalVeiculoCustodia(String placa, String marca, String modelo) {}
}
