package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeChamadoDetalhe;
import com.neritech.saas.backoffice.dto.BackofficeChamadoResumo;
import com.neritech.saas.backoffice.dto.BackofficePageResponse;
import com.neritech.saas.backoffice.dto.BackofficeResponsavelSuporte;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class BackofficeSuporteService {
    private final JdbcTemplate banco;
    @Value("${neritech.backoffice.suporte.sla.baixa-horas:72}") private int slaBaixaHoras = 72;
    @Value("${neritech.backoffice.suporte.sla.normal-horas:24}") private int slaNormalHoras = 24;
    @Value("${neritech.backoffice.suporte.sla.alta-horas:8}") private int slaAltaHoras = 8;
    @Value("${neritech.backoffice.suporte.sla.urgente-horas:4}") private int slaUrgenteHoras = 4;

    @Transactional(readOnly = true)
    public List<BackofficeResponsavelSuporte> listarResponsaveis() {
        return banco.query("""
                select distinct a.id, a.nome
                from administradores_plataforma a
                join administradores_perfis_backoffice ap on ap.administrador_id=a.id
                join perfis_backoffice p on p.id=ap.perfil_id
                where a.ativo=true and p.codigo in ('SUPORTE','ADMINISTRADOR','SUPERADMINISTRADOR')
                order by a.nome, a.id
                """, (rs, row) -> new BackofficeResponsavelSuporte(rs.getLong("id"), rs.getString("nome")));
    }

    @Transactional(readOnly = true)
    public BackofficePageResponse<BackofficeChamadoResumo> listar(int pagina, int tamanho, String busca,
            String status, String categoria, String prioridade) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe uma página válida e tamanho entre 1 e 100.");
        String termo = busca == null ? "" : busca.trim();
        if (termo.length() > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A busca deve ter no máximo 100 caracteres.");
        String statusFiltro = enumFiltro(status, List.of("ABERTO", "EM_ANDAMENTO", "AGUARDANDO_CLIENTE", "RESOLVIDO", "FECHADO"), "status");
        String categoriaFiltro = enumFiltro(categoria, List.of("ACESSO", "COBRANCA", "CADASTRO", "VEICULO", "TECNICO", "OUTRO"), "categoria");
        String prioridadeFiltro = enumFiltro(prioridade, List.of("BAIXA", "NORMAL", "ALTA", "URGENTE"), "prioridade");
        StringBuilder where = new StringBuilder(" where 1=1");
        List<Object> args = new ArrayList<>();
        if (statusFiltro != null) { where.append(" and c.status=?"); args.add(statusFiltro); }
        if (categoriaFiltro != null) { where.append(" and c.categoria=?"); args.add(categoriaFiltro); }
        if (prioridadeFiltro != null) { where.append(" and c.prioridade=?"); args.add(prioridadeFiltro); }
        if (!termo.isEmpty()) { where.append(" and lower(concat_ws(' ', c.id, e.nome_fantasia, e.razao_social, c.solicitante_nome, c.solicitante_email, c.assunto)) like ?"); args.add("%" + termo.toLowerCase(Locale.ROOT) + "%"); }
        String from = " from chamados_suporte_backoffice c join empresa e on e.id=c.empresa_id left join administradores_plataforma a on a.id=c.responsavel_id";
        Long count = banco.queryForObject("select count(*)" + from + where, Long.class, args.toArray());
        List<Object> pageArgs = new ArrayList<>(args); pageArgs.add(tamanho); pageArgs.add((long) pagina * tamanho);
        List<BackofficeChamadoResumo> items = banco.query(selectResumo() + from + where + " order by case c.prioridade when 'URGENTE' then 0 when 'ALTA' then 1 when 'NORMAL' then 2 else 3 end, c.sla_vence_em, c.id desc limit ? offset ?", (rs, n) -> resumo(rs), pageArgs.toArray());
        long total = count == null ? 0 : count;
        return new BackofficePageResponse<>(items, pagina, tamanho, total, (int) Math.ceil(total / (double) tamanho));
    }

    @Transactional(readOnly = true)
    public BackofficeChamadoDetalhe obter(long id) {
        BackofficeChamadoResumo chamado = buscar(id, false);
        List<BackofficeChamadoDetalhe.Interacao> interacoes = banco.query("""
                select i.id, i.administrador_id, a.nome administrador, i.tipo, i.status_anterior,
                       i.status_novo, i.conteudo, i.criado_em
                from interacoes_chamados_backoffice i left join administradores_plataforma a on a.id=i.administrador_id
                where i.chamado_id=? order by i.criado_em, i.id
                """, (rs, n) -> new BackofficeChamadoDetalhe.Interacao(rs.getLong("id"),
                (Long) rs.getObject("administrador_id"), rs.getString("administrador"), rs.getString("tipo"),
                rs.getString("status_anterior"), rs.getString("status_novo"), rs.getString("conteudo"),
                dataHora(rs.getTimestamp("criado_em"))), id);
        return new BackofficeChamadoDetalhe(chamado, interacoes);
    }

    @Transactional
    public long criar(long empresaId, String solicitanteNome, String solicitanteEmail, String assunto,
            String categoria, String prioridade, String descricao, BackofficeIdentity admin) {
        String cat = enumObrigatorio(categoria, List.of("ACESSO", "COBRANCA", "CADASTRO", "VEICULO", "TECNICO", "OUTRO"), "categoria");
        String prio = enumObrigatorio(prioridade, List.of("BAIXA", "NORMAL", "ALTA", "URGENTE"), "prioridade");
        boolean existe = Boolean.TRUE.equals(banco.queryForObject("select exists(select 1 from empresa where id=?)", Boolean.class, empresaId));
        if (!existe) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Empresa não encontrada.");
        int sla = switch (prio) { case "URGENTE" -> slaUrgenteHoras; case "ALTA" -> slaAltaHoras; case "BAIXA" -> slaBaixaHoras; default -> slaNormalHoras; };
        if (sla < 1 || sla > 720) throw new IllegalStateException("A configuração de SLA do suporte deve ficar entre 1 e 720 horas.");
        LocalDateTime vence = LocalDateTime.now().plusHours(sla);
        Long id = banco.queryForObject("""
                insert into chamados_suporte_backoffice
                    (empresa_id, solicitante_nome, solicitante_email, assunto, categoria, prioridade, criado_por_id, atualizado_por_id, sla_vence_em)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?) returning id
                """, Long.class, empresaId, solicitanteNome.trim(), vazioNulo(solicitanteEmail), assunto.trim(), cat, prio,
                admin.id(), admin.id(), Timestamp.valueOf(vence));
        banco.update("insert into interacoes_chamados_backoffice (chamado_id, administrador_id, tipo, conteudo) values (?, ?, 'ABERTURA', ?)", id, admin.id(), descricao.trim());
        auditar(admin, "CRIAR_CHAMADO", id, "Chamado aberto na fila administrativa.");
        return id;
    }

    @Transactional
    public void atribuir(long chamadoId, Long responsavelId, BackofficeIdentity admin) {
        BackofficeChamadoResumo chamado = buscar(chamadoId, true);
        if (responsavelId != null) {
            Boolean elegivel = banco.queryForObject("""
                    select exists(
                        select 1 from administradores_plataforma a
                        join administradores_perfis_backoffice ap on ap.administrador_id=a.id
                        join perfis_backoffice p on p.id=ap.perfil_id
                        where a.id=? and a.ativo=true
                          and p.codigo in ('SUPORTE','ADMINISTRADOR','SUPERADMINISTRADOR')
                    )
                    """, Boolean.class, responsavelId);
            if (!Boolean.TRUE.equals(elegivel)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecione um responsável ativo da equipe administrativa de suporte.");
        }
        if (java.util.Objects.equals(chamado.responsavelId(), responsavelId)) throw new ResponseStatusException(HttpStatus.CONFLICT, "O chamado já está atribuído a esse responsável.");
        String nomeAnterior = chamado.responsavel() == null ? "sem responsável" : chamado.responsavel();
        String nomeNovo = responsavelId == null ? "sem responsável" : banco.queryForObject(
                "select nome from administradores_plataforma where id=?", String.class, responsavelId);
        banco.update("update chamados_suporte_backoffice set responsavel_id=?, atualizado_em=?, atualizado_por_id=? where id=?",
                responsavelId, Timestamp.valueOf(LocalDateTime.now()), admin.id(), chamadoId);
        String historico = "Responsável alterado de " + nomeAnterior + " para " + nomeNovo + ".";
        banco.update("insert into interacoes_chamados_backoffice (chamado_id, administrador_id, tipo, conteudo) values (?, ?, 'MUDANCA_RESPONSAVEL', ?)", chamadoId, admin.id(), historico);
        auditar(admin, "ATRIBUIR_CHAMADO", chamadoId, historico);
    }

    @Transactional
    public void interagir(long id, String tipo, String conteudo, String novoStatus, BackofficeIdentity admin) {
        String texto = conteudo == null ? "" : conteudo.trim();
        if (texto.length() < 3 || texto.length() > 4000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A interação deve ter entre 3 e 4000 caracteres.");
        String tipoNormalizado = tipo == null ? "NOTA_INTERNA" : tipo.trim().toUpperCase(Locale.ROOT);
        if (!List.of("NOTA_INTERNA", "MUDANCA_STATUS").contains(tipoNormalizado)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tipo de interação inválido.");
        BackofficeChamadoResumo atual = buscar(id, true);
        if (tipoNormalizado.equals("NOTA_INTERNA")) {
            if (novoStatus != null && !novoStatus.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nota interna não altera o status.");
            banco.update("insert into interacoes_chamados_backoffice (chamado_id, administrador_id, tipo, conteudo) values (?, ?, 'NOTA_INTERNA', ?)", id, admin.id(), texto);
        } else {
            String estado = enumObrigatorio(novoStatus, List.of("ABERTO", "EM_ANDAMENTO", "AGUARDANDO_CLIENTE", "RESOLVIDO", "FECHADO"), "status");
            if (estado.equals(atual.status())) throw new ResponseStatusException(HttpStatus.CONFLICT, "O chamado já está nesse status.");
            boolean transicaoValida = switch (atual.status()) {
                case "ABERTO" -> List.of("EM_ANDAMENTO", "AGUARDANDO_CLIENTE", "RESOLVIDO").contains(estado);
                case "EM_ANDAMENTO" -> List.of("ABERTO", "AGUARDANDO_CLIENTE", "RESOLVIDO").contains(estado);
                case "AGUARDANDO_CLIENTE" -> List.of("EM_ANDAMENTO", "RESOLVIDO").contains(estado);
                case "RESOLVIDO" -> List.of("FECHADO", "ABERTO").contains(estado);
                case "FECHADO" -> "ABERTO".equals(estado);
                default -> false;
            };
            if (!transicaoValida) throw new ResponseStatusException(HttpStatus.CONFLICT, "Essa transição de estado não é permitida.");
            LocalDateTime now = LocalDateTime.now();
            banco.update("""
                    update chamados_suporte_backoffice set status=?, atualizado_em=?, atualizado_por_id=?,
                        resolvido_em=case when ?='RESOLVIDO' then ? when ?='ABERTO' then null else resolvido_em end,
                        fechado_em=case when ?='FECHADO' then ? when ?='ABERTO' then null else fechado_em end
                    where id=?
                    """, estado, Timestamp.valueOf(now), admin.id(), estado, Timestamp.valueOf(now), estado,
                    estado, Timestamp.valueOf(now), estado, id);
            banco.update("insert into interacoes_chamados_backoffice (chamado_id, administrador_id, tipo, status_anterior, status_novo, conteudo) values (?, ?, 'MUDANCA_STATUS', ?, ?, ?)", id, admin.id(), atual.status(), estado, texto);
        }
        banco.update("update chamados_suporte_backoffice set atualizado_em=?, atualizado_por_id=? where id=?", Timestamp.valueOf(LocalDateTime.now()), admin.id(), id);
        String justificativaAuditoria = tipoNormalizado.equals("MUDANCA_STATUS")
                ? "Estado do chamado atualizado para " + novoStatus.trim().toUpperCase(Locale.ROOT) + "."
                : "Nota interna registrada no histórico do chamado.";
        auditar(admin, tipoNormalizado.equals("MUDANCA_STATUS") ? "ALTERAR_STATUS_CHAMADO" : "NOTA_INTERNA_CHAMADO", id, justificativaAuditoria);
    }

    private BackofficeChamadoResumo buscar(long id, boolean bloquear) {
        try { return banco.queryForObject(selectResumo() + " from chamados_suporte_backoffice c join empresa e on e.id=c.empresa_id left join administradores_plataforma a on a.id=c.responsavel_id where c.id=?" + (bloquear ? " for update of c" : ""), (rs, n) -> resumo(rs), id); }
        catch (org.springframework.dao.EmptyResultDataAccessException ex) { throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Chamado não encontrado."); }
    }

    private String selectResumo() { return "select c.id, c.empresa_id, coalesce(nullif(e.nome_fantasia,''), e.razao_social) empresa, c.solicitante_nome, c.solicitante_email, c.assunto, c.categoria, c.prioridade, c.status, c.responsavel_id, a.nome responsavel, c.sla_vence_em, c.criado_em, c.atualizado_em"; }
    private BackofficeChamadoResumo resumo(ResultSet rs) throws SQLException { return new BackofficeChamadoResumo(rs.getLong("id"), rs.getLong("empresa_id"), rs.getString("empresa"), rs.getString("solicitante_nome"), rs.getString("solicitante_email"), rs.getString("assunto"), rs.getString("categoria"), rs.getString("prioridade"), rs.getString("status"), (Long) rs.getObject("responsavel_id"), rs.getString("responsavel"), dataHora(rs.getTimestamp("sla_vence_em")), dataHora(rs.getTimestamp("criado_em")), dataHora(rs.getTimestamp("atualizado_em"))); }
    private LocalDateTime dataHora(Timestamp ts) { return ts == null ? null : ts.toLocalDateTime(); }
    private String vazioNulo(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private String enumFiltro(String value, List<String> validos, String campo) { if (value == null || value.isBlank()) return null; return enumObrigatorio(value, validos, campo); }
    private String enumObrigatorio(String value, List<String> validos, String campo) { String normalized = value == null ? "" : value.trim().toUpperCase(Locale.ROOT); if (!validos.contains(normalized)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Valor de " + campo + " inválido."); return normalized; }
    private void auditar(BackofficeIdentity admin, String acao, long id, String justificativa) { banco.update("insert into auditoria_backoffice (administrador_id, acao, recurso, recurso_id, resultado, justificativa) values (?, ?, 'SUPORTE', ?, 'SUCESSO', ?)", admin.id(), acao, Long.toString(id), justificativa.substring(0, Math.min(1000, justificativa.length()))); }
}
