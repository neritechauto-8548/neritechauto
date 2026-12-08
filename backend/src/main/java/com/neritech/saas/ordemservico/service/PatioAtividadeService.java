package com.neritech.saas.ordemservico.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import com.neritech.saas.ordemservico.domain.enums.TipoOS;
import com.neritech.saas.portalCliente.notificacao.PortalNotificacoesService;
import com.neritech.saas.ordemservico.domain.enums.NivelCombustivel;
import com.neritech.saas.ordemservico.dto.OrdemServicoRequest;
import com.neritech.saas.ordemservico.dto.OrdemServicoResponse;
import com.neritech.saas.ordemservico.domain.enums.PrioridadeOS;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PatioAtividadeService {
    private final JdbcTemplate jdbc;
    private final UsuarioRepository usuarios;
    private final OrdemServicoService ordens;
    private final PortalNotificacoesService notificacoesPortal;

    public PatioAtividadeService(JdbcTemplate jdbc, UsuarioRepository usuarios, OrdemServicoService ordens,
                                 PortalNotificacoesService notificacoesPortal) {
        this.jdbc = jdbc;
        this.usuarios = usuarios;
        this.ordens = ordens;
        this.notificacoesPortal = notificacoesPortal;
    }

    @Transactional(readOnly = true)
    public List<Atividade> listar(String busca, Long statusId, Long situacaoId, Long diarioId,
            LocalDate inicio, LocalDate fim, Long orcamentistaId, Boolean atrasado, String tipoData, int page, int size) {
        long empresa = TenantAccess.requireCurrent();
        if (page < 0 || size < 1 || size > 200 || (busca != null && busca.length() > 100)
                || (tipoData != null && !List.of("ENTRADA", "ENTREGA").contains(tipoData))) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Filtros inválidos");
        }
        StringBuilder sql = new StringBuilder(selectAtividade()).append(" where a.empresa_id=? and a.estado='ATIVA'");
        var args = new java.util.ArrayList<Object>(); args.add(empresa);
        if (busca != null && !busca.isBlank()) {
            sql.append(" and (lower(coalesce(v.placa,'')) like ? or lower(coalesce(o.numero_os,'')) like ? or lower(c.nome_completo) like ?)");
            String termo = "%" + busca.trim().toLowerCase(java.util.Locale.ROOT) + "%";
            args.add(termo); args.add(termo); args.add(termo);
        }
        if (statusId != null) { sql.append(" and a.status_os_id=?"); args.add(statusId); }
        if (situacaoId != null) { sql.append(" and a.situacao_id=?"); args.add(situacaoId); }
        if (diarioId != null) { sql.append(" and a.diario_id=?"); args.add(diarioId); }
        String colunaData = "ENTREGA".equals(tipoData) ? "a.saida_prevista" : "a.data_entrada";
        if (inicio != null) { sql.append(" and ").append(colunaData).append(">=?"); args.add(inicio.atStartOfDay()); }
        if (fim != null) { sql.append(" and ").append(colunaData).append("<?"); args.add(fim.plusDays(1).atStartOfDay()); }
        if (orcamentistaId != null) { sql.append(" and a.orcamentista_id=?"); args.add(orcamentistaId); }
        if (atrasado != null) { sql.append(" and (a.saida_prevista < current_timestamp)=?"); args.add(atrasado); }
        sql.append(" order by a.data_entrada desc, a.id desc limit ? offset ?"); args.add(size); args.add((long) page * size);
        return jdbc.query(sql.toString(), PatioAtividadeService::mapAtividade, args.toArray());
    }

    @Transactional(readOnly=true)
    public Opcoes opcoes(){long empresa=TenantAccess.requireCurrent();
        var clientes=jdbc.query("select id,coalesce(nullif(trim(nome_completo),''),nullif(trim(nome_fantasia),''),nullif(trim(razao_social),''),'Cliente') as nome from cliente where empresa_id=? order by nome,id limit 500",(rs,n)->new ClienteOpcao(rs.getLong("id"),rs.getString("nome")),empresa);
        var veiculos=jdbc.query("select v.id,v.cliente_id,v.placa,coalesce(m.nome,'') as modelo from veiculos v left join modelos_veiculos m on m.id=v.modelo_id and m.empresa_id=v.empresa_id where v.empresa_id=? order by v.placa,v.id limit 1000",(rs,n)->new VeiculoOpcao(rs.getLong("id"),rs.getLong("cliente_id"),rs.getString("placa"),rs.getString("modelo")),empresa);
        var status=jdbc.query("select id,nome,cor_identificacao,codigo from status_os where empresa_id=? and ativo=true and coalesce(finaliza_os,false)=false and coalesce(cancela_os,false)=false order by ordem_exibicao,id",(rs,n)->new StatusOpcao(rs.getLong("id"),rs.getString("nome"),rs.getString("cor_identificacao"),rs.getString("codigo")),empresa);
        var equipe=jdbc.query("select id,nome_completo from funcionarios where empresa_id=? and status='ATIVO' order by nome_completo,id",(rs,n)->new EquipeOpcao(rs.getLong("id"),rs.getString("nome_completo")),empresa);
        var servicos=jdbc.query("select id,nome,round(tempo_previsto_horas*60)::int as minutos from servicos where empresa_id=? and ativo=true order by nome,id",(rs,n)->new ServicoOpcao(rs.getLong("id"),rs.getString("nome"),rs.getInt("minutos")),empresa);
        String empresaNome=jdbc.queryForObject("select coalesce(nullif(nome_fantasia,''),razao_social) from empresa where id=?",String.class,empresa);
        return new Opcoes(empresa,empresaNome,clientes,veiculos,status,equipe,servicos);
    }

    @Transactional(readOnly = true)
    public Atividade buscar(long id) {
        long empresa = TenantAccess.requireCurrent();
        return jdbc.query(selectAtividade() + " where a.empresa_id=? and a.id=?",
                PatioAtividadeService::mapAtividade, empresa, id).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Atividade não encontrada"));
    }

    @Transactional
    public Atividade registrarRecepcao(long id) {
        long empresa = TenantAccess.requireCurrent();
        long usuarioId = usuarioAtual(empresa).getId();
        List<String> estados = jdbc.query("select estado from patio_atividades where empresa_id=? and id=? for update",
                (rs, row) -> rs.getString("estado"), empresa, id);
        if (estados.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Atividade não encontrada");
        }

        Integer confirmada = jdbc.queryForObject("""
                select count(*) from patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo='RECEBIDA'
                """, Integer.class, empresa, id);
        if (confirmada == null || confirmada == 0) {
            if (!"ATIVA".equals(estados.getFirst())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Somente uma atividade ativa pode registrar uma nova recepção");
            }
            jdbc.update("""
                    insert into patio_atividade_eventos (empresa_id,atividade_id,usuario_id,tipo,descricao)
                    values (?,?,?,'RECEBIDA','Recepção física do veículo registrada')
                    on conflict (empresa_id,atividade_id) where tipo='RECEBIDA' do nothing
                    """, empresa, id, usuarioId);
        }
        return buscar(id);
    }

    @Transactional
    public Atividade registrarEntrega(long id) {
        long empresa = TenantAccess.requireCurrent();
        long usuarioId = usuarioAtual(empresa).getId();
        List<EntregaContexto> contextos = jdbc.query("""
                select a.estado, a.cliente_id, a.ordem_servico_id, a.saida_real, os.data_entrega,
                       status_os.codigo as ordem_status_codigo
                from patio_atividades a
                left join ordens_servico os on os.id=a.ordem_servico_id and os.empresa_id=a.empresa_id
                left join status_os on status_os.id=os.status_id and status_os.empresa_id=os.empresa_id
                where a.empresa_id=? and a.id=?
                for update of a
                """, (rs, row) -> new EntregaContexto(rs.getString("estado"), rs.getLong("cliente_id"),
                rs.getObject("ordem_servico_id", Long.class),
                rs.getTimestamp("saida_real") == null ? null : rs.getTimestamp("saida_real").toLocalDateTime(),
                rs.getTimestamp("data_entrega") == null ? null : rs.getTimestamp("data_entrega").toLocalDateTime(),
                rs.getString("ordem_status_codigo")), empresa, id);
        if (contextos.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Atividade não encontrada");
        }
        EntregaContexto contexto = contextos.getFirst();

        Integer entregue = jdbc.queryForObject("""
                select count(*) from patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo='ENTREGUE'
                """, Integer.class, empresa, id);
        if (entregue != null && entregue > 0) return buscar(id);
        if (!"ATIVA".equals(contexto.estado()) || contexto.saidaReal() != null || contexto.dataEntrega() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A atividade já foi encerrada ou possui uma saída registrada sem evento de entrega.");
        }
        Integer recebida = jdbc.queryForObject("""
                select count(*) from patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo='RECEBIDA'
                """, Integer.class, empresa, id);
        if (recebida == null || recebida == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Registre a recepção física antes de liberar a saída do veículo.");
        }

        if (contexto.ordemServicoId() != null) {
            if (!"PRONTO_RETIRADA".equals(contexto.ordemStatusCodigo())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "A ordem de serviço precisa estar pronta para retirada antes da entrega.");
            }
            Long statusEntregue = jdbc.query("""
                    select id from status_os
                    where empresa_id=? and codigo='ENTREGUE' and ativo=true
                    order by id limit 1
                    """, (rs, row) -> rs.getLong("id"), empresa).stream().findFirst().orElse(null);
            if (statusEntregue == null) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "O status de entrega não está configurado para esta empresa.");
            }
            int osAtualizada = jdbc.update("""
                    update ordens_servico
                    set status_id=?, data_entrega=current_timestamp, data_atualizacao=current_timestamp,
                        versao=versao+1
                    where empresa_id=? and id=? and data_entrega is null
                      and status_id=(select id from status_os
                                     where empresa_id=? and codigo='PRONTO_RETIRADA' and ativo=true)
                    """, statusEntregue, empresa, contexto.ordemServicoId(), empresa);
            if (osAtualizada == 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "A ordem de serviço mudou. Atualize os dados antes de registrar a entrega.");
            }
        }

        int atividadeAtualizada = jdbc.update("""
                update patio_atividades
                set estado='CONCLUIDA', saida_real=current_timestamp, versao=versao+1,
                    atualizado_por=?, data_atualizacao=current_timestamp
                where empresa_id=? and id=? and estado='ATIVA' and saida_real is null
                """, usuarioId, empresa, id);
        if (atividadeAtualizada == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A atividade mudou. Atualize os dados antes de registrar a entrega.");
        }
        jdbc.update("""
                insert into patio_atividade_eventos (empresa_id,atividade_id,usuario_id,tipo,descricao)
                values (?, ?, ?, 'ENTREGUE', 'Saída física do veículo registrada')
                """, empresa, id, usuarioId);
        notificacoesPortal.registrarEventoOperacional(empresa, contexto.clienteId(), "RETIRADA",
                "RETIRADA:" + id, "Veículo entregue", "A oficina registrou a entrega do seu veículo.",
                "RETIRADA", Long.toString(id));
        return buscar(id);
    }

    @Transactional
    public Atividade criar(CriarAtividade request) {
        long empresa = TenantAccess.requireCurrent(); long usuarioId = usuarioAtual(empresa).getId();
        validarReferencias(empresa, request.clienteId(), request.veiculoId(), request.orcamentistaId(), request.statusOSId());
        exigirFuncionarioAtivo(empresa, request.orcamentistaId());
        validarDatas(request.dataEntrada(), request.saidaPrevista());
        Long diario = request.diarioId();
        Long situacao = request.situacaoId();
        if (diario != null) exigirDiarioAberto(empresa, diario);
        if (situacao == null) situacao = situacaoPadrao(empresa);
        if (situacao != null) exigirSituacao(empresa, situacao);
        Long osId = null;
        String numeroOs = null;
        if (Boolean.TRUE.equals(request.gerarOrdemServico())) {
            numeroOs = "PA-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase(java.util.Locale.ROOT);
            OrdemServicoResponse ordem = ordens.create(new OrdemServicoRequest(empresa, numeroOs,
                    request.clienteId(), request.veiculoId(), request.statusOSId(), TipoOS.MANUTENCAO,
                    PrioridadeOS.NORMAL, request.dataEntrada(), request.saidaPrevista(),
                    request.quilometragemEntrada(), request.nivelCombustivelEntrada(),
                    request.orcamentistaId(), null, null, request.observacaoInicial(), null, null,
                    request.observacaoInicial(), null, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO,
                    BigDecimal.ZERO, BigDecimal.ZERO, null, null, BigDecimal.ZERO, false, null, null));
            osId = ordem.id();
        }
        Long id = inserirAtividade(empresa, usuarioId, request, situacao, osId, numeroOs);
        return buscar(id);
    }

    @Transactional
    public OrdemServicoResponse abrirOrdem(OrdemServicoRequest ordem, boolean gerarAtividade) {
        long empresa = TenantAccess.require(ordem.empresaId());
        if (ordem.clienteId() == null || ordem.consultorResponsavelId() == null
                || ordem.dataAbertura() == null || ordem.statusId() == null) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Informe cliente, orçamentista, status e data de entrada.");
        }
        if (!gerarAtividade) return ordens.create(ordem);

        validarReferencias(empresa, ordem.clienteId(), ordem.veiculoId(),
                ordem.consultorResponsavelId(), ordem.statusId());
        validarDatas(ordem.dataAbertura(), ordem.dataPromessa());
        long usuario = usuarioAtual(empresa).getId();
        var dados = new CriarAtividade(ordem.clienteId(), ordem.veiculoId(), ordem.consultorResponsavelId(),
                ordem.statusId(), null, null, ordem.dataAbertura(), ordem.dataPromessa(), ordem.problemaRelatado(),
                false, ordem.quilometragemEntrada(), ordem.nivelCombustivelEntrada());
        OrdemServicoResponse criada = ordens.create(ordem);
        inserirAtividade(empresa, usuario, dados, situacaoPadrao(empresa), criada.id(), criada.numeroOS());
        return criada;
    }

    private Long inserirAtividade(long empresa, long usuarioId, CriarAtividade request, Long situacao,
                                 Long osId, String numeroOs) {
        Long id = jdbc.queryForObject("""
                insert into patio_atividades (empresa_id,cliente_id,veiculo_id,orcamentista_id,status_os_id,
                    situacao_id,diario_id,ordem_servico_id,data_entrada,saida_prevista,observacao_inicial,
                    estado,criado_por,atualizado_por)
                values (?,?,?,?,?,?,?,?,?,?,?,'ATIVA',?,?) returning id
                """, Long.class, empresa, request.clienteId(), request.veiculoId(), request.orcamentistaId(),
                request.statusOSId(), situacao, request.diarioId(), osId, request.dataEntrada(), request.saidaPrevista(),
                normalizar(request.observacaoInicial()), usuarioId, usuarioId);
        evento(empresa, id, usuarioId, "CRIADA", "Atividade criada" + (numeroOs == null ? "" : " com OS " + numeroOs));
        return id;
    }

    @Transactional
    public Atividade atualizar(long id, AtualizarAtividade request) {
        long empresa = TenantAccess.requireCurrent(); long usuarioId = usuarioAtual(empresa).getId();
        Atividade atual = buscar(id);
        validarAssociacaoOrdem(empresa, atual, request);
        validarReferencias(empresa, request.clienteId(), request.veiculoId(), request.orcamentistaId(), request.statusOSId());
        if (!Objects.equals(atual.orcamentistaId(), request.orcamentistaId())) {
            exigirFuncionarioAtivo(empresa, request.orcamentistaId());
        }
        validarDatas(request.dataEntrada(), request.saidaPrevista());
        if (request.situacaoId() != null) exigirSituacao(empresa, request.situacaoId());
        if (request.diarioId() != null) exigirDiarioAberto(empresa, request.diarioId());
        int n = jdbc.update("""
                update patio_atividades set cliente_id=?,veiculo_id=?,orcamentista_id=?,status_os_id=?,
                    situacao_id=?,diario_id=?,data_entrada=?,saida_prevista=?,observacao_inicial=?,
                    versao=versao+1,atualizado_por=?,data_atualizacao=current_timestamp
                where empresa_id=? and id=? and estado='ATIVA' and versao=?
                """, request.clienteId(), request.veiculoId(), request.orcamentistaId(), request.statusOSId(),
                request.situacaoId(), request.diarioId(), request.dataEntrada(), request.saidaPrevista(),
                normalizar(request.observacaoInicial()), usuarioId, empresa, id, request.versao());
        if (n == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "A atividade mudou ou não está ativa; atualize e tente novamente");
        List<String> alteracoes = new ArrayList<>();
        adicionarAlteracao(alteracoes, "clienteId", atual.clienteId(), request.clienteId(), true);
        adicionarAlteracao(alteracoes, "veiculoId", atual.veiculoId(), request.veiculoId(), true);
        adicionarAlteracao(alteracoes, "orcamentistaId", atual.orcamentistaId(), request.orcamentistaId(), true);
        adicionarAlteracao(alteracoes, "statusOSId", atual.statusOSId(), request.statusOSId(), true);
        adicionarAlteracao(alteracoes, "situacaoId", atual.situacaoId(), request.situacaoId(), true);
        adicionarAlteracao(alteracoes, "diarioId", atual.diarioId(), request.diarioId(), true);
        adicionarAlteracao(alteracoes, "dataEntrada", atual.dataEntrada(), request.dataEntrada(), true);
        adicionarAlteracao(alteracoes, "saidaPrevista", atual.saidaPrevista(), request.saidaPrevista(), true);
        adicionarAlteracao(alteracoes, "observacaoInicial", atual.observacaoInicial(), request.observacaoInicial(), false);
        String detalheAlteracoes = alteracoes.isEmpty() ? "sem alteração de campos" : String.join("; ", alteracoes);
        evento(empresa, id, usuarioId, "ATUALIZADA", "Correção v" + atual.versao() + "→v"
                + (atual.versao() + 1) + "; campos: " + detalheAlteracoes);
        return buscar(id);
    }

    private void validarAssociacaoOrdem(long empresa, Atividade atividade, AtualizarAtividade request) {
        if (atividade.ordemServicoId() == null) return;
        List<OrdemAssociada> ordens = jdbc.query("""
                select cliente_id, veiculo_id from ordens_servico
                where empresa_id=? and id=? for update
                """, (rs, row) -> new OrdemAssociada(rs.getLong("cliente_id"), rs.getLong("veiculo_id")),
                empresa, atividade.ordemServicoId());
        if (ordens.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A ordem de serviço vinculada não está disponível; atualize o Pátio antes de editar.");
        }
        OrdemAssociada ordem = ordens.getFirst();
        boolean associacaoJaInconsistente = !Objects.equals(atividade.clienteId(), ordem.clienteId())
                || !Objects.equals(atividade.veiculoId(), ordem.veiculoId());
        boolean tentativaDeTrocarAssociacao = !Objects.equals(request.clienteId(), ordem.clienteId())
                || !Objects.equals(request.veiculoId(), ordem.veiculoId());
        if (associacaoJaInconsistente || tentativaDeTrocarAssociacao) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cliente e veículo de atividade vinculada devem permanecer iguais aos da OS; altere a ordem de serviço vinculada.");
        }
    }

    @Transactional
    public void cancelar(long id, int versao) {
        long empresa = TenantAccess.requireCurrent(); long usuarioId = usuarioAtual(empresa).getId();
        List<CancelamentoContexto> atividades = jdbc.query("""
                select estado, versao from patio_atividades
                where empresa_id=? and id=?
                for update
                """, (rs, row) -> new CancelamentoContexto(rs.getString("estado"), rs.getInt("versao")),
                empresa, id);
        if (atividades.isEmpty() || !"ATIVA".equals(atividades.getFirst().estado())
                || atividades.getFirst().versao() != versao) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A atividade mudou ou já foi cancelada");
        }
        Integer eventosCustodia = jdbc.queryForObject("""
                select count(*) from patio_atividade_eventos
                where empresa_id=? and atividade_id=? and tipo in ('RECEBIDA','ENTREGUE')
                """, Integer.class, empresa, id);
        if (eventosCustodia != null && eventosCustodia > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Não é possível cancelar enquanto houver registro de custódia; registre a entrega real do veículo.");
        }
        int n = jdbc.update("""
                update patio_atividades set estado='CANCELADA',versao=versao+1,atualizado_por=?,
                    data_atualizacao=current_timestamp where empresa_id=? and id=? and estado='ATIVA' and versao=?
                """, usuarioId, empresa, id, versao);
        if (n == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "A atividade mudou ou já foi cancelada");
        evento(empresa, id, usuarioId, "CANCELADA", "Atividade cancelada pelo usuário");
    }

    @Transactional(readOnly = true)
    public List<Situacao> situacoes() {
        return jdbc.query("select id,nome,cor,ordem_exibicao,padrao,versao from patio_situacoes where empresa_id=? and ativo=true order by ordem_exibicao,id",
                (rs, n) -> new Situacao(rs.getLong("id"), rs.getString("nome"), rs.getString("cor"), rs.getInt("ordem_exibicao"), rs.getBoolean("padrao"), rs.getInt("versao")), TenantAccess.requireCurrent());
    }

    @Transactional
    public Situacao criarSituacao(String nome, String cor) {
        long empresa = TenantAccess.requireCurrent();
        if (nome == null || nome.isBlank() || nome.trim().length() > 80 || cor == null || !cor.matches("#[0-9A-Fa-f]{6}"))
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Nome ou cor da situação inválidos");
        Long ordem = jdbc.queryForObject("select coalesce(max(ordem_exibicao),-1)+1 from patio_situacoes where empresa_id=? and ativo=true", Long.class, empresa);
        Long id = jdbc.queryForObject("insert into patio_situacoes (empresa_id,nome,cor,ordem_exibicao,criado_por) values (?,?,?,?,?) returning id",
                Long.class, empresa, nome.trim(), cor.toUpperCase(java.util.Locale.ROOT), ordem, usuarioAtual(empresa).getId());
        return situacoes().stream().filter(s -> s.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional
    public Situacao definirSituacaoPadrao(long id) {
        long empresa = TenantAccess.requireCurrent();
        if (jdbc.update("update patio_situacoes set padrao=false,versao=versao+1,data_atualizacao=current_timestamp where empresa_id=? and padrao=true", empresa) > 0) { /* transaction owns the transition */ }
        int n = jdbc.update("update patio_situacoes set padrao=true,versao=versao+1,data_atualizacao=current_timestamp where empresa_id=? and id=? and ativo=true", empresa, id);
        if (n == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Situação não encontrada");
        return situacoes().stream().filter(s -> s.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<Diario> diarios(String estado) {
        long empresa = TenantAccess.requireCurrent();
        if (estado != null && !List.of("ABERTO", "FECHADO").contains(estado)) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Estado inválido");
        String sql = "select id,data_diario,estado,versao from patio_diarios where empresa_id=?" +
                (estado == null ? "" : " and estado=?") + " order by data_diario desc,id desc limit 100";
        var mapper = (org.springframework.jdbc.core.RowMapper<Diario>) (rs, n) ->
                new Diario(rs.getLong("id"), rs.getDate("data_diario").toLocalDate(), rs.getString("estado"), rs.getInt("versao"));
        return estado == null ? jdbc.query(sql, mapper, empresa) : jdbc.query(sql, mapper, empresa, estado);
    }

    @Transactional
    public Diario criarDiario(LocalDate data) {
        long empresa = TenantAccess.requireCurrent(); long user = usuarioAtual(empresa).getId();
        if (data == null) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Data do diário obrigatória");
        Long id = jdbc.queryForObject("insert into patio_diarios (empresa_id,data_diario,aberto_por) values (?,?::date,?) returning id", Long.class, empresa, data, user);
        return diario(id, empresa);
    }

    @Transactional
    public Diario fecharDiario(long id, int versao) {
        long empresa = TenantAccess.requireCurrent(); long user = usuarioAtual(empresa).getId();
        int n = jdbc.update("update patio_diarios set estado='FECHADO',fechado_por=?,fechado_em=current_timestamp,versao=versao+1 where empresa_id=? and id=? and estado='ABERTO' and versao=?", user, empresa, id, versao);
        if (n == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "O diário mudou ou já está fechado");
        return diario(id, empresa);
    }

    @Transactional
    public Atividade moverSituacao(long atividadeId, long diarioId, long situacaoId, int versao) {
        long empresa = TenantAccess.requireCurrent(); long user = usuarioAtual(empresa).getId();
        exigirDiarioAberto(empresa, diarioId); exigirSituacao(empresa, situacaoId);
        int n = jdbc.update("update patio_atividades set diario_id=?,situacao_id=?,versao=versao+1,atualizado_por=?,data_atualizacao=current_timestamp where empresa_id=? and id=? and estado='ATIVA' and versao=?",
                diarioId, situacaoId, user, empresa, atividadeId, versao);
        if (n == 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "A atividade mudou; atualize o diário");
        evento(empresa, atividadeId, user, "SITUACAO", "Atividade movida no diário");
        return buscar(atividadeId);
    }

    @Transactional
    public List<Observacao> adicionarObservacao(long atividadeId, String texto) {
        long empresa = TenantAccess.requireCurrent(); long user = usuarioAtual(empresa).getId();
        if (texto == null || texto.isBlank() || texto.trim().length() > 2000) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Observação obrigatória (máximo 2.000 caracteres)");
        if (jdbc.queryForObject("select count(*) from patio_atividades where empresa_id=? and id=? and estado='ATIVA'", Integer.class, empresa, atividadeId) == 0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Atividade não encontrada");
        jdbc.update("insert into patio_atividade_observacoes (empresa_id,atividade_id,usuario_id,observacao) values (?,?,?,?)", empresa, atividadeId, user, texto.trim());
        evento(empresa, atividadeId, user, "OBSERVACAO", "Observação adicionada");
        return observacoes(atividadeId);
    }

    @Transactional(readOnly = true)
    public List<Observacao> observacoes(long atividadeId) {
        long empresa = TenantAccess.requireCurrent();
        return jdbc.query("select o.id,o.observacao,o.data_cadastro,u.nome_completo from patio_atividade_observacoes o join usuarios u on u.id=o.usuario_id and u.empresa_id=o.empresa_id where o.empresa_id=? and o.atividade_id=? order by o.data_cadastro,o.id",
                (rs, n) -> new Observacao(rs.getLong("id"), rs.getString("observacao"), rs.getTimestamp("data_cadastro").toLocalDateTime(), rs.getString("nome_completo")), empresa, atividadeId);
    }

    @Transactional(readOnly = true)
    public List<ServicoAtividade> servicos(long atividadeId) {
        long empresa = TenantAccess.requireCurrent();
        validarAtividadeAtiva(empresa, atividadeId);
        return jdbc.query("""
                select x.id,x.servico_id,s.nome,x.funcionario_id,f.nome_completo as funcionario,
                    x.situacao,x.minutos_previstos,x.ordem_execucao
                from patio_atividade_servicos x join servicos s on s.id=x.servico_id and s.empresa_id=x.empresa_id
                left join funcionarios f on f.id=x.funcionario_id and f.empresa_id=x.empresa_id
                where x.empresa_id=? and x.atividade_id=? order by x.ordem_execucao,x.id
                """, (rs,n) -> new ServicoAtividade(rs.getLong("id"),rs.getLong("servico_id"),rs.getString("nome"),
                rs.getObject("funcionario_id",Long.class),rs.getString("funcionario"),rs.getString("situacao"),
                rs.getInt("minutos_previstos"),rs.getInt("ordem_execucao")), empresa, atividadeId);
    }

    @Transactional
    public List<ServicoAtividade> adicionarServico(long atividadeId, Long servicoId, Long funcionarioId, Integer minutos) {
        long empresa=TenantAccess.requireCurrent(); long user=usuarioAtual(empresa).getId(); validarAtividadeAtiva(empresa,atividadeId);
        if(servicoId==null || jdbc.queryForObject("select count(*) from servicos where empresa_id=? and id=? and ativo=true",Integer.class,empresa,servicoId)==0)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,"Serviço não encontrado nesta empresa");
        if (funcionarioId != null) exigirFuncionarioAtivo(empresa, funcionarioId);
        if(minutos==null || minutos<0 || minutos>100000) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,"Tempo previsto inválido");
        Integer ordem=jdbc.queryForObject("select coalesce(max(ordem_execucao),-1)+1 from patio_atividade_servicos where empresa_id=? and atividade_id=?",Integer.class,empresa,atividadeId);
        jdbc.update("insert into patio_atividade_servicos (empresa_id,atividade_id,servico_id,funcionario_id,ordem_execucao,minutos_previstos,criado_por) values (?,?,?,?,?,?,?)",empresa,atividadeId,servicoId,funcionarioId,ordem,minutos,user);
        evento(empresa,atividadeId,user,"SERVICO","Serviço adicionado à atividade");
        return servicos(atividadeId);
    }

    @Transactional(readOnly = true)
    public List<Evento> historico(long atividadeId) {
        long empresa=TenantAccess.requireCurrent(); validarAtividade(empresa,atividadeId);
        return jdbc.query("select e.id,e.tipo,e.descricao,e.data_cadastro,u.nome_completo as autor from patio_atividade_eventos e left join usuarios u on u.id=e.usuario_id and u.empresa_id=e.empresa_id where e.empresa_id=? and e.atividade_id=? order by e.data_cadastro desc,e.id desc",
                (rs,n)->new Evento(rs.getLong("id"),rs.getString("tipo"),rs.getString("descricao"),rs.getTimestamp("data_cadastro").toLocalDateTime(),rs.getString("autor")),empresa,atividadeId);
    }

    private void validarAtividade(long empresa,long id) {
        if(jdbc.queryForObject("select count(*) from patio_atividades where empresa_id=? and id=?",Integer.class,empresa,id)==0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Atividade não encontrada");
    }

    private void exigirFuncionarioAtivo(long empresa, Long id) {
        Boolean ativo = jdbc.query("select id from funcionarios where empresa_id=? and id=? and status='ATIVO' for share",
                rs -> { return rs.next(); }, empresa, id);
        if (!Boolean.TRUE.equals(ativo)) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Selecione um funcionário ativo nesta empresa.");
        }
    }
    private void validarAtividadeAtiva(long empresa,long id) {
        if(jdbc.queryForObject("select count(*) from patio_atividades where empresa_id=? and id=? and estado='ATIVA'",Integer.class,empresa,id)==0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Atividade ativa não encontrada");
    }

    private void validarReferencias(long empresa, Long clienteId, Long veiculoId, Long funcionarioId, Long statusId) {
        if (clienteId == null || jdbc.queryForObject("select count(*) from cliente where empresa_id=? and id=?", Integer.class, empresa, clienteId) == 0)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Cliente não encontrado nesta empresa");
        if (veiculoId == null || jdbc.queryForObject("select count(*) from veiculos where empresa_id=? and id=? and cliente_id=?", Integer.class, empresa, veiculoId, clienteId) == 0)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Veículo não pertence ao cliente informado");
        if (funcionarioId == null || jdbc.queryForObject("select count(*) from funcionarios where empresa_id=? and id=?", Integer.class, empresa, funcionarioId) == 0)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Orçamentista não encontrado nesta empresa");
        if (statusId == null || jdbc.queryForObject("select count(*) from status_os where empresa_id=? and id=? and ativo=true and coalesce(finaliza_os,false)=false and coalesce(cancela_os,false)=false", Integer.class, empresa, statusId) == 0)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Status inválido para uma atividade ativa");
    }

    private Long situacaoPadrao(long empresa) {
        return jdbc.query("select id from patio_situacoes where empresa_id=? and ativo=true and padrao=true", (rs, n) -> rs.getLong(1), empresa).stream().findFirst().orElse(null);
    }
    private void exigirSituacao(long empresa, long id) {
        if (jdbc.queryForObject("select count(*) from patio_situacoes where empresa_id=? and id=? and ativo=true", Integer.class, empresa, id) == 0)
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Situação não encontrada nesta empresa");
    }
    private void exigirDiarioAberto(long empresa, long id) {
        if (jdbc.queryForObject("select count(*) from patio_diarios where empresa_id=? and id=? and estado='ABERTO'", Integer.class, empresa, id) == 0)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Diário não encontrado ou fechado");
    }
    private void validarDatas(LocalDateTime entrada, LocalDateTime saida) {
        if (entrada == null || saida == null || saida.isBefore(entrada)) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "A saída prevista deve ser igual ou posterior à entrada");
    }
    private Usuario usuarioAtual(long empresa) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário autenticado obrigatório");
        return usuarios.findByEmailIgnoreCaseAndEmpresaId(auth.getName(), empresa)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Usuário fora da empresa autenticada"));
    }
    private Diario diario(long id, long empresa) {
        return jdbc.query("select id,data_diario,estado,versao from patio_diarios where empresa_id=? and id=?",
                (rs, n) -> new Diario(rs.getLong("id"), rs.getDate("data_diario").toLocalDate(), rs.getString("estado"), rs.getInt("versao")), empresa, id).stream().findFirst().orElseThrow();
    }
    private void evento(long empresa, long atividadeId, Long usuarioId, String tipo, String descricao) {
        jdbc.update("insert into patio_atividade_eventos (empresa_id,atividade_id,usuario_id,tipo,descricao) values (?,?,?,?,?)", empresa, atividadeId, usuarioId, tipo, descricao);
    }
    private static void adicionarAlteracao(List<String> alteracoes, String campo, Object anterior,
                                            Object novo, boolean exibirValores) {
        if (Objects.equals(anterior, novo)) return;
        alteracoes.add(exibirValores ? campo + ": " + anterior + " → " + novo : campo);
    }
    private static String normalizar(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private static String selectAtividade() {
        return """
            select a.id,a.empresa_id,a.cliente_id,a.veiculo_id,a.orcamentista_id,a.status_os_id,a.situacao_id,
                a.diario_id,a.ordem_servico_id,o.numero_os,os_status.codigo as ordem_status_codigo,
                a.data_entrada,a.saida_prevista,a.saida_real,
                a.observacao_inicial,a.estado,a.versao,c.nome_completo as cliente,v.placa,m.nome as modelo,
                f.nome_completo as orcamentista,s.nome as status_nome,s.codigo as status_codigo,
                ps.nome as situacao_nome,ps.cor as situacao_cor,
                (select e.data_cadastro from patio_atividade_eventos e
                    where e.empresa_id=a.empresa_id and e.atividade_id=a.id and e.tipo='RECEBIDA'
                    order by e.data_cadastro,e.id limit 1) as recepcao_real_em,
                (select count(*) from patio_atividade_servicos x where x.empresa_id=a.empresa_id and x.atividade_id=a.id) as servicos_total
            from patio_atividades a
            join cliente c on c.id=a.cliente_id and c.empresa_id=a.empresa_id
            join veiculos v on v.id=a.veiculo_id and v.empresa_id=a.empresa_id
            left join modelos_veiculos m on m.id=v.modelo_id and m.empresa_id=v.empresa_id
            join funcionarios f on f.id=a.orcamentista_id and f.empresa_id=a.empresa_id
            join status_os s on s.id=a.status_os_id and s.empresa_id=a.empresa_id
            left join patio_situacoes ps on ps.id=a.situacao_id and ps.empresa_id=a.empresa_id
            left join ordens_servico o on o.id=a.ordem_servico_id and o.empresa_id=a.empresa_id
            left join status_os os_status on os_status.id=o.status_id and os_status.empresa_id=o.empresa_id
            """;
    }
    private static Atividade mapAtividade(ResultSet rs, int row) throws SQLException {
        return new Atividade(rs.getLong("id"),rs.getLong("empresa_id"),rs.getLong("cliente_id"),rs.getLong("veiculo_id"),
                rs.getLong("orcamentista_id"),rs.getLong("status_os_id"),rs.getObject("situacao_id",Long.class),
                rs.getObject("diario_id",Long.class),rs.getObject("ordem_servico_id",Long.class),rs.getString("numero_os"),
                rs.getString("ordem_status_codigo"),
                rs.getTimestamp("data_entrada").toLocalDateTime(),rs.getTimestamp("saida_prevista").toLocalDateTime(),
                rs.getTimestamp("saida_real") == null ? null : rs.getTimestamp("saida_real").toLocalDateTime(),
                rs.getString("observacao_inicial"),rs.getString("estado"),rs.getInt("versao"),rs.getString("cliente"),
                rs.getString("placa"),rs.getString("modelo"),rs.getString("orcamentista"),rs.getString("status_nome"),
                rs.getString("status_codigo"),rs.getString("situacao_nome"),rs.getString("situacao_cor"),
                rs.getTimestamp("recepcao_real_em") == null ? null : rs.getTimestamp("recepcao_real_em").toLocalDateTime(),
                rs.getInt("servicos_total"));
    }

    public record CriarAtividade(Long clienteId, Long veiculoId, Long orcamentistaId, Long statusOSId,
            Long situacaoId, Long diarioId, LocalDateTime dataEntrada, LocalDateTime saidaPrevista,
            String observacaoInicial, Boolean gerarOrdemServico, Integer quilometragemEntrada,
            NivelCombustivel nivelCombustivelEntrada) {}
    public record AtualizarAtividade(Long clienteId, Long veiculoId, Long orcamentistaId, Long statusOSId,
            Long situacaoId, Long diarioId, LocalDateTime dataEntrada, LocalDateTime saidaPrevista,
            String observacaoInicial, Integer versao) {}
    public record Atividade(Long id,Long empresaId,Long clienteId,Long veiculoId,Long orcamentistaId,Long statusOSId,
            Long situacaoId,Long diarioId,Long ordemServicoId,String numeroOS,String ordemStatusCodigo,LocalDateTime dataEntrada,
            LocalDateTime saidaPrevista,LocalDateTime saidaReal,String observacaoInicial,String estado,int versao,
            String cliente,String placa,String modelo,String orcamentista,String statusNome,String statusCodigo,
            String situacaoNome,String situacaoCor,LocalDateTime recepcaoRealEm,int servicosTotal) {}
    public record Situacao(Long id,String nome,String cor,int ordemExibicao,boolean padrao,int versao) {}
    public record Diario(Long id,LocalDate data,String estado,int versao) {}
    public record Observacao(Long id,String texto,LocalDateTime dataCadastro,String autor) {}
    public record ServicoAtividade(Long id,Long servicoId,String nome,Long funcionarioId,String funcionario,
            String situacao,int minutosPrevistos,int ordem) {}
    public record Evento(Long id,String tipo,String descricao,LocalDateTime dataCadastro,String autor) {}
    private record EntregaContexto(String estado, Long clienteId, Long ordemServicoId, LocalDateTime saidaReal,
            LocalDateTime dataEntrega, String ordemStatusCodigo) {}
    private record CancelamentoContexto(String estado, int versao) {}
    private record OrdemAssociada(Long clienteId, Long veiculoId) {}
    public record ClienteOpcao(Long id,String nome){}
    public record VeiculoOpcao(Long id,Long clienteId,String placa,String modelo){}
    public record StatusOpcao(Long id,String nome,String cor,String codigo){}
    public record EquipeOpcao(Long id,String nome){}
    public record ServicoOpcao(Long id,String nome,int minutosPrevistos){}
    public record Opcoes(Long empresaId,String empresa,List<ClienteOpcao> clientes,List<VeiculoOpcao> veiculos,
            List<StatusOpcao> status,List<EquipeOpcao> equipe,List<ServicoOpcao> servicos){}
}
