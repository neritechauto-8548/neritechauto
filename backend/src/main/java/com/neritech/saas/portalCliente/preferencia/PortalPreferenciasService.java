package com.neritech.saas.portalCliente.preferencia;

import com.fasterxml.jackson.databind.JsonNode;
import com.neritech.saas.portalCliente.auth.PortalPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class PortalPreferenciasService {
    private static final List<Chave> CATALOGO = List.of(
            new Chave(Finalidade.AGENDAMENTO, Canal.PORTAL), new Chave(Finalidade.AGENDAMENTO, Canal.EMAIL),
            new Chave(Finalidade.ORCAMENTO, Canal.PORTAL), new Chave(Finalidade.ORCAMENTO, Canal.EMAIL),
            new Chave(Finalidade.SERVICO, Canal.PORTAL), new Chave(Finalidade.SERVICO, Canal.EMAIL),
            new Chave(Finalidade.RETIRADA, Canal.PORTAL), new Chave(Finalidade.RETIRADA, Canal.EMAIL),
            new Chave(Finalidade.MANUTENCAO, Canal.PORTAL), new Chave(Finalidade.MANUTENCAO, Canal.EMAIL));
    private static final Set<String> CAMPOS_RAIZ = Set.of("versao", "itens");
    private static final Set<String> CAMPOS_ITEM = Set.of("finalidade", "canal", "habilitada");

    private final JdbcTemplate jdbc;

    public PortalPreferenciasService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public PortalPreferenciasResposta obter(PortalPrincipal principal) {
        return resposta(estado(principal.contaId()));
    }

    @Transactional(readOnly = true)
    public boolean habilitada(long contaId, String finalidade, String canal) {
        Chave chave;
        try {
            chave = new Chave(Finalidade.valueOf(finalidade), Canal.valueOf(canal));
        } catch (IllegalArgumentException invalida) {
            throw new IllegalArgumentException("Finalidade/canal de preferência operacional inválido.", invalida);
        }
        if (!CATALOGO.contains(chave)) {
            throw new IllegalArgumentException("Finalidade/canal de preferência operacional inválido.");
        }
        Long quantidade = jdbc.queryForObject(
                "SELECT count(*) FROM public.preferencias_portal WHERE conta_id=?", Long.class, contaId);
        if (quantidade == null || quantidade == 0) return true;
        if (quantidade != CATALOGO.size()) {
            throw new IllegalStateException("Preferências do Portal inconsistentes para a conta.");
        }
        Boolean habilitada = jdbc.queryForObject("""
                SELECT habilitada FROM public.preferencias_portal
                WHERE conta_id=? AND finalidade=? AND canal=?
                """, Boolean.class, contaId, finalidade, canal);
        if (habilitada == null) throw new IllegalStateException("Preferência operacional não encontrada.");
        return habilitada;
    }

    @Transactional
    public PortalPreferenciasResposta alterar(PortalPrincipal principal, JsonNode requisicao) {
        Pedido pedido = validar(requisicao);
        List<Long> contasAtivas = jdbc.query("""
                SELECT id FROM public.contas_portal WHERE id=? AND estado='ATIVA' FOR UPDATE
                """, (rs, linha) -> rs.getLong("id"), principal.contaId());
        if (contasAtivas.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão do Portal inválida.");
        }

        Estado atual = estado(principal.contaId());
        if (pedido.versao() != atual.versao()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "As preferências foram alteradas em outra sessão. Atualize os dados antes de salvar.");
        }
        if (atual.versao() == Integer.MAX_VALUE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A versão das preferências atingiu o limite.");
        }

        int novaVersao = atual.versao() + 1;
        for (PortalPreferenciasResposta.Item item : pedido.itens()) {
            jdbc.update("""
                    INSERT INTO public.preferencias_portal
                        (conta_id, finalidade, canal, habilitada, versao, atualizada_em)
                    VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                    ON CONFLICT (conta_id, finalidade, canal) DO UPDATE
                    SET habilitada=EXCLUDED.habilitada, versao=EXCLUDED.versao,
                        atualizada_em=CURRENT_TIMESTAMP
                    """, principal.contaId(), item.finalidade(), item.canal(), item.habilitada(), novaVersao);
        }
        jdbc.update("""
                INSERT INTO public.auditoria_portal
                    (conta_id, ator_tipo, ator_id, acao, resultado, recurso_tipo)
                VALUES (?, 'CLIENTE', ?, 'PREFERENCIAS_ALTERADAS', 'SUCESSO', 'PREFERENCIAS_PORTAL')
                """, principal.contaId(), principal.contaId());
        return resposta(estado(principal.contaId()));
    }

    private Estado estado(long contaId) {
        List<Registro> registros = jdbc.query("""
                SELECT finalidade, canal, habilitada, versao
                FROM public.preferencias_portal WHERE conta_id=?
                ORDER BY finalidade, canal
                """, this::mapear, contaId);
        if (registros.isEmpty()) {
            // All channels stayed enabled before preferences existed; preserve that behavior on first access.
            return new Estado(0, CATALOGO.stream()
                    .map(chave -> new PortalPreferenciasResposta.Item(chave.finalidade().name(), chave.canal().name(), true))
                    .toList());
        }
        if (registros.size() != CATALOGO.size()
                || registros.stream().map(Registro::versao).distinct().count() != 1) {
            throw new IllegalStateException("Preferências do Portal inconsistentes para a conta.");
        }
        Map<Chave, Boolean> valores = new HashMap<>();
        for (Registro registro : registros) {
            valores.put(new Chave(Finalidade.valueOf(registro.finalidade()), Canal.valueOf(registro.canal())),
                    registro.habilitada());
        }
        if (!valores.keySet().equals(Set.copyOf(CATALOGO))) {
            throw new IllegalStateException("Catálogo de preferências do Portal incompleto.");
        }
        List<PortalPreferenciasResposta.Item> itens = CATALOGO.stream()
                .map(chave -> new PortalPreferenciasResposta.Item(chave.finalidade().name(), chave.canal().name(),
                        valores.get(chave)))
                .toList();
        return new Estado(registros.getFirst().versao(), itens);
    }

    private PortalPreferenciasResposta resposta(Estado estado) {
        return new PortalPreferenciasResposta(estado.versao(), estado.itens());
    }

    private Registro mapear(ResultSet rs, int linha) throws SQLException {
        return new Registro(rs.getString("finalidade"), rs.getString("canal"),
                rs.getBoolean("habilitada"), rs.getInt("versao"));
    }

    private Pedido validar(JsonNode requisicao) {
        if (!objetoComCampos(requisicao, CAMPOS_RAIZ)) {
            throw invalida("Informe somente a versão e a lista completa de preferências.");
        }
        JsonNode versao = requisicao.get("versao");
        JsonNode itens = requisicao.get("itens");
        if (!versao.isIntegralNumber() || !versao.canConvertToInt() || versao.intValue() < 0
                || !itens.isArray() || itens.size() != CATALOGO.size()) {
            throw invalida("A versão e as dez preferências são obrigatórias.");
        }

        List<PortalPreferenciasResposta.Item> preferencias = new ArrayList<>();
        Set<Chave> chaves = new HashSet<>();
        for (JsonNode item : itens) {
            if (!objetoComCampos(item, CAMPOS_ITEM)
                    || !item.get("finalidade").isTextual()
                    || !item.get("canal").isTextual()
                    || !item.get("habilitada").isBoolean()) {
                throw invalida("Cada preferência deve informar finalidade, canal e habilitada.");
            }
            try {
                Finalidade finalidade = Finalidade.valueOf(item.get("finalidade").textValue());
                Canal canal = Canal.valueOf(item.get("canal").textValue());
                Chave chave = new Chave(finalidade, canal);
                if (!CATALOGO.contains(chave) || !chaves.add(chave)) {
                    throw invalida("Existem finalidades ou canais duplicados ou não permitidos.");
                }
                preferencias.add(new PortalPreferenciasResposta.Item(finalidade.name(), canal.name(),
                        item.get("habilitada").booleanValue()));
            } catch (IllegalArgumentException desconhecida) {
                throw invalida("A finalidade ou o canal informado não é permitido.");
            }
        }
        if (!chaves.equals(Set.copyOf(CATALOGO))) {
            throw invalida("Informe uma opção para cada finalidade e canal.");
        }
        return new Pedido(versao.intValue(), List.copyOf(preferencias));
    }

    private boolean objetoComCampos(JsonNode node, Set<String> esperados) {
        if (node == null || !node.isObject()) return false;
        Set<String> campos = new HashSet<>();
        node.fieldNames().forEachRemaining(campos::add);
        return campos.equals(esperados);
    }

    private ResponseStatusException invalida(String mensagem) {
        return new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, mensagem);
    }

    private enum Finalidade { AGENDAMENTO, ORCAMENTO, SERVICO, RETIRADA, MANUTENCAO }
    private enum Canal { PORTAL, EMAIL }
    private record Chave(Finalidade finalidade, Canal canal) { }
    private record Pedido(int versao, List<PortalPreferenciasResposta.Item> itens) { }
    private record Registro(String finalidade, String canal, boolean habilitada, int versao) { }
    private record Estado(int versao, List<PortalPreferenciasResposta.Item> itens) { }
}
