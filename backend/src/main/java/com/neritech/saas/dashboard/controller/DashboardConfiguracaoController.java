package com.neritech.saas.dashboard.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.gestaoUsuarios.dto.UsuarioResponse;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import com.neritech.saas.ordemservico.domain.enums.TipoOS;

/** Layout pessoal da Home. Nenhuma chave de empresa ou usuario e recebida do cliente. */
@RestController
@RequestMapping({"/api/dashboard/configuracao", "/dashboard/configuracao"})
@RequiredArgsConstructor
public class DashboardConfiguracaoController {
    private final JdbcTemplate jdbc;
    private final UsuarioService usuarioService;
    private final ObjectMapper mapper;

    private static final Set<String> COMPONENTES = Set.of(
        "ordens", "financeiro-os", "gerencial", "padrao", "faturamento-geral",
        "ticket-medio", "faturamento-passagem", "fluxo-caixa", "custo-vendas",
        "despesas-receitas", "faturamento-despesas", "comparativo-seguradoras",
        "custo-fixo-variavel", "pecas-servicos", "passagem-veiculos",
        "desempenho-equipe", "clientes-sem-movimentacao");
    private static final Set<String> TIPOS = Set.of("grafico","indicador","listagem");
    private static final List<WidgetConfig> PADRAO = List.of(
        new WidgetConfig("financeiro-os","listagem",2,2,"Financeiro",List.of("recebiveisDoDia","contasPagarVencidas","contasPagarMes","recebiveisMes","valoresVencidos"),null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null),
        new WidgetConfig("ordens","indicador",2,2,"Ordens de serviço",List.of("ticketMedio","ticketMedioMes","veiculosEmAtraso"),null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null));

    public record WidgetConfig(String id, String tipo, Integer colunas, Integer gradeVersao,
            String titulo, List<String> campos, String tipoGrafico, String tipoCurva,
            Boolean ocultarZeros, String periodo, LocalDate dataInicio, LocalDate dataFim,
            List<String> tiposOS, List<String> situacoes, List<Long> seguradoras,
            List<Long> contasBancarias, List<Long> empresas, String tipoFluxo,
            String tipoData, String granularidade, Boolean exibirDespesasVencidas,
            Boolean exibirRecebimentosVencidos) {
        public WidgetConfig(String id, String tipo, Integer colunas) {
            this(id,tipo,colunas,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null);
        }
        public WidgetConfig(String id, String tipo, Integer colunas, Integer gradeVersao) {
            this(id,tipo,colunas,gradeVersao,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null);
        }
    }
    public record Configuracao(List<WidgetConfig> componentes) {}

    private record Escopo(Long empresaId, Long usuarioId) {}

    private Escopo escopo() {
        long empresaId = TenantAccess.requireCurrent();
        UsuarioResponse usuario = usuarioService.getCurrentUser();
        if (usuario == null || usuario.getId() == null || usuario.getEmpresaId() == null
            || !usuario.getEmpresaId().equals(empresaId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Usuario sem vinculo com a empresa atual");
        }
        return new Escopo(empresaId, usuario.getId());
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Configuracao consultar() {
        Escopo e = escopo();
        List<String> encontrados = jdbc.query(
            "SELECT configuracao FROM dashboard_componentes_usuario WHERE empresa_id=? AND usuario_id=?",
            (rs, row) -> rs.getString(1), e.empresaId(), e.usuarioId());
        if (encontrados.isEmpty()) return new Configuracao(PADRAO);
        try {
            List<WidgetConfig> items = mapper.readValue(encontrados.get(0), new TypeReference<>() {});
            validar(items);
            return new Configuracao(items);
        } catch (JsonProcessingException | ResponseStatusException exc) {
            // Nao ocultar corrupcao de layout substituindo dados silenciosamente.
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                "Configuracao do painel invalida", exc);
        }
    }

    @PutMapping
    @Transactional
    public Configuracao salvar(@RequestBody Configuracao entrada) {
        Escopo e = escopo();
        if (entrada == null) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,"Layout invalido");
        validar(entrada.componentes());
        try {
            String json = mapper.writeValueAsString(entrada.componentes());
            jdbc.update("""
                INSERT INTO dashboard_componentes_usuario
                    (empresa_id, usuario_id, configuracao, atualizado_em)
                VALUES (?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT (empresa_id, usuario_id) DO UPDATE
                    SET configuracao = EXCLUDED.configuracao,
                        atualizado_em = CURRENT_TIMESTAMP
                """, e.empresaId(), e.usuarioId(), json);
            return new Configuracao(List.copyOf(entrada.componentes()));
        } catch (JsonProcessingException exc) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                "Falha na serializacao da configuracao", exc);
        }
    }

    private static void validar(List<WidgetConfig> items) {
        if (items == null || items.size() > COMPONENTES.size()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                "Quantidade de componentes invalida");
        }
        Set<String> ids = new HashSet<>();
        for (WidgetConfig w: items) {
            if (w == null || !COMPONENTES.contains(w.id()) || !ids.add(w.id())
                || !TIPOS.contains(w.tipo()) || w.colunas() == null
                || w.colunas() < 1 || w.colunas() > (Integer.valueOf(2).equals(w.gradeVersao()) ? 4 : 2)
                || (w.gradeVersao()!=null && w.gradeVersao()!=1 && w.gradeVersao()!=2)) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Componente ou configuracao nao permitidos");
            }
            validarOpcoes(w);
        }
    }

    private static void validarOpcoes(WidgetConfig w) {
        if (w.titulo()!=null && (w.titulo().isBlank() || w.titulo().trim().length()>80))
            invalido("Titulo do componente invalido");
        if (w.tipoGrafico()!=null && !Set.of("linha","barras","pizza").contains(w.tipoGrafico()))
            invalido("Tipo de grafico invalido");
        if (w.tipoCurva()!=null && !Set.of("linear","suave").contains(w.tipoCurva()))
            invalido("Tipo de curva invalido");
        if (w.periodo()!=null && !Set.of("hoje","ontem","7dias","30dias","mes","personalizado").contains(w.periodo()))
            invalido("Periodo invalido");
        if (w.dataInicio()!=null && w.dataFim()!=null && (w.dataInicio().isAfter(w.dataFim())
                || w.dataFim().isAfter(LocalDate.now()) || ChronoUnit.DAYS.between(w.dataInicio(),w.dataFim())>366))
            invalido("Intervalo de datas invalido");
        if ((w.dataInicio()==null)!=(w.dataFim()==null)) invalido("Informe as duas datas do periodo");
        Set<String> campos=Set.of("contasReceber","contasPagar","valoresVencidos","recebiveisDoDia","contasPagarVencidas","contasPagarMes","recebiveisMes","faturamentoMes","despesasMes",
                "ticketMedio","ticketMedioMes","entregasMes","veiculosEmAtraso","osAbertas","osAbertasTotal",
                "osAutorizadasMes","osAutorizadasTotal","osCanceladasMes","osCanceladasTotal","osFechadasMes",
                "osFechadasTotal","entradasVeiculosMes","saidasVeiculosMes","faturamentoAnterior","lucroMes",
                "receitas","despesas","ticketMedioRealMes","fluxoCaixa","custoVendas","comparativoSeguradoras",
                "custoFixoVariavel","pecasServicos","desempenhoEquipe","clientesSemMovimentacao");
        validarLista(w.campos(),campos,"Campo de componente invalido");
        validarLista(w.tiposOS(),java.util.Arrays.stream(TipoOS.values()).map(Enum::name).collect(java.util.stream.Collectors.toSet()),"Tipo de OS invalido");
        validarLista(w.situacoes(),Set.of("ABERTO","AUTORIZADO","FECHADO","CANCELADO"),"Situacao invalida");
        if (w.tipoFluxo()!=null && !w.tipoFluxo().isBlank() && !Set.of("ENTRADA","SAIDA").contains(w.tipoFluxo())) invalido("Tipo de fluxo invalido");
        if (w.tipoData()!=null && !w.tipoData().isBlank() && !Set.of("VENCIMENTO","PAGAMENTO").contains(w.tipoData())) invalido("Tipo de data invalido");
        if (w.granularidade()!=null && !w.granularidade().isBlank() && !Set.of("DIA","SEMANA","MES","ANO").contains(w.granularidade())) invalido("Granularidade invalida");
        long empresa=TenantAccess.requireCurrent();
        if (w.empresas()!=null && w.empresas().stream().anyMatch(id->id==null || id!=empresa))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,"A configuracao nao pode consultar outra empresa");
        validarIds(w.seguradoras());validarIds(w.contasBancarias());
    }

    private static void validarLista(List<String> values,Set<String> allowed,String message) {
        if(values==null)return;
        if(values.size()>30 || new HashSet<>(values).size()!=values.size() || values.stream().anyMatch(v->!allowed.contains(v))) invalido(message);
    }
    private static void validarIds(List<Long> values) {
        if(values!=null && (values.size()>100 || values.stream().anyMatch(v->v==null || v<1))) invalido("Filtro de identificadores invalido");
    }
    private static void invalido(String message) { throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,message); }
}
