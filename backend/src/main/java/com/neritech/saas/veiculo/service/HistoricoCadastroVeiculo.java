package com.neritech.saas.veiculo.service;

import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Component
public class HistoricoCadastroVeiculo {
    private final JdbcTemplate jdbc;
    private final UsuarioRepository usuarios;

    HistoricoCadastroVeiculo(JdbcTemplate jdbc, UsuarioRepository usuarios) {
        this.jdbc = jdbc;
        this.usuarios = usuarios;
    }

    void bloquearEscritas(Long empresa) {
        jdbc.queryForObject("select id from empresa where id = ? for no key update", Long.class, empresa);
    }

    void transferir(Long empresa, Long veiculo, Long anterior, Long novo) {
        jdbc.update("""
                insert into historico_proprietarios_veiculos
                    (empresa_id, veiculo_id, cliente_anterior_id, cliente_novo_id, usuario_responsavel_id)
                values (?, ?, ?, ?, ?)
                """, empresa, veiculo, anterior, novo, responsavel(empresa));
    }

    void registrarQuilometragem(Long empresa, Long veiculo, Integer anterior, Integer atual, String justificativa, String origem) {
        jdbc.update("""
                insert into historico_quilometragem_veiculos
                    (empresa_id, veiculo_id, quilometragem_anterior, quilometragem, justificativa, usuario_responsavel_id, origem)
                values (?, ?, ?, ?, ?, ?, ?)
                """, empresa, veiculo, anterior, atual, justificativa, responsavel(empresa), origem);
    }

    List<Movimento> listar(Long empresa, Long veiculo) {
        return jdbc.query("""
                select * from (
                    select id, data_alteracao, 'TRANSFERENCIA' as tipo, null::integer as quilometragem,
                           null::varchar as justificativa, usuario_responsavel_id
                      from historico_proprietarios_veiculos where empresa_id = ? and veiculo_id = ?
                    union all
                    select id, data_alteracao, 'QUILOMETRAGEM', quilometragem, justificativa, usuario_responsavel_id
                      from historico_quilometragem_veiculos where empresa_id = ? and veiculo_id = ?
                ) eventos order by data_alteracao desc, tipo, id desc limit 100
                """, (rs, linha) -> new Movimento(rs.getObject("data_alteracao", LocalDateTime.class),
                rs.getString("tipo"), rs.getObject("quilometragem", Integer.class),
                rs.getString("justificativa"), rs.getLong("usuario_responsavel_id")),
                empresa, veiculo, empresa, veiculo);
    }

    boolean temVinculos(Long empresa, Long veiculo) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                with alvo(empresa_id, veiculo_id) as (values (cast(? as bigint), cast(? as bigint)))
                select exists (
                    select 1 from ordens_servico join alvo using (empresa_id, veiculo_id)
                    union all select 1 from propostas_orcamento join alvo using (empresa_id, veiculo_id)
                    union all select 1 from agd_agendamentos join alvo using (empresa_id, veiculo_id)
                    union all select 1 from agd_lista_espera join alvo using (empresa_id, veiculo_id)
                    union all select 1 from inspecoes_veiculos join alvo using (empresa_id, veiculo_id)
                    union all select 1 from diagnosticos join alvo using (empresa_id, veiculo_id)
                    union all select 1 from patio_atividades join alvo using (empresa_id, veiculo_id)
                    union all select 1 from gar_garantias join alvo using (empresa_id, veiculo_id)
                    union all select 1 from historico_proprietarios_veiculos join alvo using (empresa_id, veiculo_id)
                    union all select 1 from historico_quilometragem_veiculos join alvo using (empresa_id, veiculo_id)
                )
                """, Boolean.class, empresa, veiculo));
    }

    void auditar(Long empresa, Long veiculo, String operacao) {
        jdbc.update("""
                insert into logs_alteracoes (
                    empresa_id, tabela_afetada, registro_id, operacao, campos_alterados,
                    valores_novos, usuario_responsavel, contexto_operacao, data_alteracao
                ) values (?, 'veiculos', ?, ?, '[]', '{}', ?, 'GESTAO_VEICULOS', current_timestamp)
                """, empresa, veiculo, operacao, responsavel(empresa));
    }

    private Long responsavel(Long empresa) {
        var autenticacao = SecurityContextHolder.getContext().getAuthentication();
        if (autenticacao == null || !autenticacao.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário responsável não identificado.");
        }
        return usuarios.findByEmailIgnoreCaseAndEmpresaId(autenticacao.getName(), empresa)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário fora da empresa autenticada."))
                .getId();
    }

    public record Movimento(LocalDateTime data, String tipo, Integer quilometragem, String justificativa, Long usuarioResponsavelId) {}
}
