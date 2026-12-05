package com.neritech.saas.relatorios.controller;

import com.neritech.saas.common.tenancy.TenantContext;
import com.neritech.saas.empresa.repository.EmpresaRepository;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Relatórios tenant-scoped de clientes cadastrados. */
@RestController
@RequestMapping("/v1/relatorios/clientes")
@PreAuthorize("hasRole('ADMIN') or hasAuthority('perm_relatorio_visualizar_relatorios')")
public class RelatorioClientesController {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final Set<String> TIPOS_PESSOA = Set.of("PESSOA_FISICA", "PESSOA_JURIDICA");
    private static final Set<String> SITUACOES = Set.of("ATIVO", "INATIVO", "BLOQUEADO", "PROSPECTO");
    private static final Set<String> GENEROS = Set.of("M", "F", "O");

    private final NamedParameterJdbcTemplate jdbc;
    private final EmpresaRepository empresas;
    private final JasperRelatorioService jasper;

    public RelatorioClientesController(
            NamedParameterJdbcTemplate jdbc,
            EmpresaRepository empresas,
            JasperRelatorioService jasper) {
        this.jdbc = jdbc;
        this.empresas = empresas;
        this.jasper = jasper;
    }

    @GetMapping("/opcoes")
    public Opcoes opcoes() {
        long empresa = TenantContext.getCurrentTenant();
        var estados = jdbc.query(
                "select distinct upper(trim(estado)) nome from enderecos_clientes "
                        + "where empresa_id=:empresa and nullif(trim(estado),'') is not null order by 1",
                Map.of("empresa", empresa),
                (r, n) -> r.getString("nome"));
        var marcas = jdbc.query(
                "select distinct marca.id,marca.nome from marcas_veiculos marca "
                        + "join veiculos v on v.marca_id=marca.id and v.empresa_id=:empresa "
                        + "where marca.empresa_id=:empresa or marca.empresa_id is null order by marca.nome",
                Map.of("empresa", empresa),
                (r, n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        var recomendacoes = jdbc.query(
                "select id,descricao nome from recomendacoes_cliente "
                        + "where empresa_id=:empresa order by descricao",
                Map.of("empresa", empresa),
                (r, n) -> new Opcao(r.getLong("id"), r.getString("nome")));
        return new Opcoes(empresa, nomeEmpresa(empresa), estados, marcas, recomendacoes);
    }

    @GetMapping("/cidades")
    public List<String> cidades(@RequestParam String estado) {
        long empresa = TenantContext.getCurrentTenant();
        String uf = normalizar(estado);
        if (uf == null || !uf.matches("[A-Z]{2}")) {
            throw erro(HttpStatus.BAD_REQUEST, "Selecione uma unidade federativa válida.");
        }
        return jdbc.query(
                "select min(trim(cidade)) nome from enderecos_clientes "
                        + "where empresa_id=:empresa and upper(trim(estado))=:estado "
                        + "and nullif(trim(cidade),'') is not null "
                        + "group by lower(trim(cidade)) order by 1",
                Map.of("empresa", empresa, "estado", uf),
                (r, n) -> r.getString("nome"));
    }

    @GetMapping("/modelos")
    public List<Opcao> modelos(@RequestParam Long marcaId) {
        long empresa = TenantContext.getCurrentTenant();
        if (marcaId == null || marcaId <= 0) {
            throw erro(HttpStatus.BAD_REQUEST, "Selecione uma marca válida.");
        }
        return jdbc.query(
                "select distinct modelo.id,modelo.nome from modelos_veiculos modelo "
                        + "join marcas_veiculos marca on marca.id=modelo.marca_id "
                        + "and (marca.empresa_id=:empresa or marca.empresa_id is null) "
                        + "join veiculos v on v.modelo_id=modelo.id and v.marca_id=marca.id "
                        + "and v.empresa_id=:empresa "
                        + "where modelo.empresa_id=:empresa and modelo.marca_id=:marca "
                        + "order by modelo.nome",
                Map.of("empresa", empresa, "marca", marcaId),
                (r, n) -> new Opcao(r.getLong("id"), r.getString("nome")));
    }

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public Resultado consultar(
            @RequestParam(required = false) String tipoPessoa,
            @RequestParam(required = false) String situacao,
            @RequestParam(required = false) String genero,
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) String cidade,
            @RequestParam(required = false) Long marcaId,
            @RequestParam(required = false) Long modeloId,
            @RequestParam(required = false) LocalDate cadastroInicio,
            @RequestParam(required = false) LocalDate cadastroFim,
            @RequestParam(required = false) Integer aniversarioInicio,
            @RequestParam(required = false) Integer aniversarioFim,
            @RequestParam(defaultValue = "false") boolean considerarAno,
            @RequestParam(required = false) List<Long> recomendacaoIds) {
        return consultarInterno(
                tipoPessoa, situacao, genero, estado, cidade, marcaId, modeloId,
                cadastroInicio, cadastroFim, aniversarioInicio, aniversarioFim,
                considerarAno, recomendacaoIds);
    }

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(
            @RequestParam(required = false) String tipoPessoa,
            @RequestParam(required = false) String situacao,
            @RequestParam(required = false) String genero,
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) String cidade,
            @RequestParam(required = false) Long marcaId,
            @RequestParam(required = false) Long modeloId,
            @RequestParam(required = false) LocalDate cadastroInicio,
            @RequestParam(required = false) LocalDate cadastroFim,
            @RequestParam(required = false) Integer aniversarioInicio,
            @RequestParam(required = false) Integer aniversarioFim,
            @RequestParam(defaultValue = "false") boolean considerarAno,
            @RequestParam(required = false) List<Long> recomendacaoIds) {
        var resultado = consultarInterno(
                tipoPessoa, situacao, genero, estado, cidade, marcaId, modeloId,
                cadastroInicio, cadastroFim, aniversarioInicio, aniversarioFim,
                considerarAno, recomendacaoIds);
        Map<String, Object> parametros = new HashMap<>();
        parametros.put("NOME_EMPRESA", resultado.empresa());
        parametros.put("TITULO", "Clientes");
        parametros.put("PERIODO", resultado.periodo());
        parametros.put("EMISSAO", LocalDate.now().format(DATA));
        parametros.put("TOTAL", resultado.linhas().size());
        byte[] arquivo = jasper.gerarRelatorioPdf(
                "clientes_relatorio", parametros,
                resultado.linhas().stream().map(Linha::paraMapa).toList());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=clientes.pdf")
                .contentType(MediaType.APPLICATION_PDF)
                .body(arquivo);
    }

    private Resultado consultarInterno(
            String tipoInformado,
            String situacaoInformada,
            String generoInformado,
            String estadoInformado,
            String cidadeInformada,
            Long marca,
            Long modelo,
            LocalDate inicio,
            LocalDate fim,
            Integer aniversarioInicio,
            Integer aniversarioFim,
            boolean considerarAno,
            List<Long> recomendacoes) {
        long empresa = TenantContext.getCurrentTenant();
        String tipo = validarCodigo(tipoInformado, TIPOS_PESSOA, "Tipo de pessoa inválido.");
        String situacao = validarCodigo(situacaoInformada, SITUACOES, "Situação de cliente inválida.");
        String genero = validarCodigo(generoInformado, GENEROS, "Gênero inválido.");
        String estado = normalizar(estadoInformado);
        String cidade = normalizarTexto(cidadeInformada);

        if ((inicio == null) != (fim == null)) {
            throw erro(HttpStatus.BAD_REQUEST, "Informe as duas datas de cadastro.");
        }
        if (inicio != null && inicio.isAfter(fim)) {
            throw erro(HttpStatus.BAD_REQUEST, "A data inicial do cadastro deve ser anterior à data final.");
        }
        if (estado != null && !estado.matches("[A-Z]{2}")) {
            throw erro(HttpStatus.BAD_REQUEST, "Selecione uma unidade federativa válida.");
        }
        if (cidade != null && estado == null) {
            throw erro(HttpStatus.BAD_REQUEST, "Selecione o estado antes de informar a cidade.");
        }
        if (marca != null && marca <= 0) {
            throw erro(HttpStatus.BAD_REQUEST, "Selecione uma marca válida.");
        }
        if (modelo != null && (modelo <= 0 || marca == null)) {
            throw erro(HttpStatus.BAD_REQUEST, "Selecione uma marca válida antes do modelo.");
        }
        validarAniversarios(aniversarioInicio, aniversarioFim);
        if (recomendacoes != null && !recomendacoes.isEmpty()) {
            throw erro(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "O vínculo entre recomendações e clientes ainda não está definido no domínio; esse filtro não pode ser aplicado.");
        }

        var parametros = new MapSqlParameterSource().addValue("empresa", empresa);
        StringBuilder filtros = new StringBuilder(" where c.empresa_id=:empresa");
        if (tipo != null) {
            filtros.append(" and c.tipo_cliente=:tipo");
            parametros.addValue("tipo", tipo);
        }
        if (situacao != null) {
            filtros.append(" and c.status=:situacao");
            parametros.addValue("situacao", situacao);
        }
        if (genero != null) {
            filtros.append(" and c.sexo=:genero");
            parametros.addValue("genero", genero);
        }
        if (estado != null || cidade != null) {
            filtros.append(" and exists (select 1 from enderecos_clientes e ")
                    .append("where e.cliente_id=c.id and e.empresa_id=c.empresa_id");
            if (estado != null) {
                filtros.append(" and upper(trim(e.estado))=:estado");
                parametros.addValue("estado", estado);
            }
            if (cidade != null) {
                filtros.append(" and lower(trim(e.cidade))=lower(:cidade)");
                parametros.addValue("cidade", cidade);
            }
            filtros.append(')');
        }
        if (modelo != null) {
            filtros.append(" and exists (select 1 from veiculos v ")
                    .append("join modelos_veiculos m on m.id=v.modelo_id and m.empresa_id=v.empresa_id ")
                    .append("join marcas_veiculos marca on marca.id=v.marca_id ")
                    .append("and (marca.empresa_id=v.empresa_id or marca.empresa_id is null) ")
                    .append("where v.cliente_id=c.id and v.empresa_id=c.empresa_id ")
                    .append("and v.modelo_id=:modelo and m.marca_id=v.marca_id");
            parametros.addValue("modelo", modelo);
            if (marca != null) {
                filtros.append(" and v.marca_id=:marca and m.marca_id=:marca");
                parametros.addValue("marca", marca);
            }
            filtros.append(')');
        } else if (marca != null) {
            filtros.append(" and exists (select 1 from veiculos v ")
                    .append("join marcas_veiculos marca on marca.id=v.marca_id ")
                    .append("and (marca.empresa_id=v.empresa_id or marca.empresa_id is null) ")
                    .append("where v.cliente_id=c.id and v.empresa_id=c.empresa_id and v.marca_id=:marca)");
            parametros.addValue("marca", marca);
        }
        if (inicio != null) {
            filtros.append(" and c.data_cadastro::date>=:inicio and c.data_cadastro::date<=:fim");
            parametros.addValue("inicio", inicio).addValue("fim", fim);
        }
        if (aniversarioInicio != null) {
            String expressao = "(extract(month from c.data_nascimento)::int*100+extract(day from c.data_nascimento)::int)";
            if (aniversarioInicio <= aniversarioFim) {
                filtros.append(" and ").append(expressao).append(" between :ai and :af");
            } else {
                filtros.append(" and (").append(expressao).append(" >= :ai or ")
                        .append(expressao).append(" <= :af)");
            }
            parametros.addValue("ai", aniversarioInicio).addValue("af", aniversarioFim);
            if (considerarAno) {
                filtros.append(" and extract(year from c.data_nascimento)=extract(year from current_date)");
            }
        }

        StringBuilder enderecoDetalhe = new StringBuilder(
                "where e.cliente_id=c.id and e.empresa_id=c.empresa_id");
        if (estado != null) {
            enderecoDetalhe.append(" and upper(trim(e.estado))=:estado");
        }
        if (cidade != null) {
            enderecoDetalhe.append(" and lower(trim(e.cidade))=lower(:cidade)");
        }

        StringBuilder veiculoDetalhe = new StringBuilder(
                "where v.cliente_id=c.id and v.empresa_id=c.empresa_id");
        if (marca != null) {
            veiculoDetalhe.append(" and v.marca_id=:marca");
        }
        if (modelo != null) {
            veiculoDetalhe.append(" and v.modelo_id=:modelo");
        }

        String consulta = "select c.id,c.tipo_cliente,"
                + "coalesce(nullif(c.nome_fantasia,''),nullif(c.razao_social,''),c.nome_completo) nome,"
                + "coalesce(c.cpf,c.cnpj,'') documento,coalesce(c.status,'') situacao,coalesce(c.sexo,'') genero,"
                + "c.data_nascimento,c.data_cadastro::date data_cadastro,"
                + "coalesce(endereco.estado,'') estado,coalesce(endereco.cidade,'') cidade,"
                + "coalesce(marca.nome,'') marca,coalesce(modelo.nome,'') modelo "
                + "from cliente c "
                + "left join lateral (select e.estado,e.cidade from enderecos_clientes e "
                + enderecoDetalhe + " "
                + "order by e.principal desc,e.id limit 1) endereco on true "
                + "left join lateral (select v.marca_id,v.modelo_id from veiculos v "
                + veiculoDetalhe + " order by v.id limit 1) veiculo on true "
                + "left join marcas_veiculos marca on marca.id=veiculo.marca_id "
                + "and (marca.empresa_id=c.empresa_id or marca.empresa_id is null) "
                + "left join modelos_veiculos modelo on modelo.id=veiculo.modelo_id "
                + "and modelo.empresa_id=c.empresa_id and modelo.marca_id=veiculo.marca_id"
                + filtros + " order by nome limit 10000";

        List<Linha> linhas = jdbc.query(consulta, parametros, (r, n) -> new Linha(
                r.getLong("id"),
                r.getString("tipo_cliente"),
                r.getString("nome"),
                r.getString("documento"),
                r.getString("situacao"),
                r.getString("genero"),
                r.getDate("data_nascimento") == null ? "" : r.getDate("data_nascimento").toLocalDate().format(DATA),
                r.getDate("data_cadastro") == null ? "" : r.getDate("data_cadastro").toLocalDate().format(DATA),
                r.getString("estado"),
                r.getString("cidade"),
                r.getString("marca"),
                r.getString("modelo")));
        String periodo = inicio == null
                ? "Todos os períodos"
                : inicio.format(DATA) + " a " + fim.format(DATA);
        return new Resultado(nomeEmpresa(empresa), periodo, linhas);
    }

    private String nomeEmpresa(long empresaId) {
        var empresa = empresas.findById(empresaId)
                .orElseThrow(() -> erro(HttpStatus.NOT_FOUND, "Empresa da sessão não encontrada."));
        return empresa.getNomeFantasia() == null || empresa.getNomeFantasia().isBlank()
                ? empresa.getRazaoSocial()
                : empresa.getNomeFantasia();
    }

    private static String validarCodigo(String valor, Set<String> aceitos, String mensagem) {
        String normalizado = normalizar(valor);
        if (normalizado != null && !aceitos.contains(normalizado)) {
            throw erro(HttpStatus.BAD_REQUEST, mensagem);
        }
        return normalizado;
    }

    private static String normalizar(String valor) {
        if (valor == null || valor.isBlank()) return null;
        return valor.trim().toUpperCase(Locale.ROOT);
    }

    private static String normalizarTexto(String valor) {
        if (valor == null || valor.isBlank()) return null;
        return valor.trim();
    }

    private static void validarAniversarios(Integer inicio, Integer fim) {
        if ((inicio == null) != (fim == null)) {
            throw erro(HttpStatus.BAD_REQUEST, "Informe as duas datas de aniversário no formato DD/MM.");
        }
        if (inicio == null) return;
        validarAniversario(inicio);
        validarAniversario(fim);
    }

    private static void validarAniversario(int mesDia) {
        int mes = mesDia / 100;
        int dia = mesDia % 100;
        try {
            LocalDate.of(2000, mes, dia);
        } catch (DateTimeException ex) {
            throw erro(HttpStatus.BAD_REQUEST, "Informe datas válidas no formato DD/MM.");
        }
    }

    private static ResponseStatusException erro(HttpStatus status, String mensagem) {
        return new ResponseStatusException(status, mensagem);
    }

    public record Opcao(Long id, String nome) {}
    public record Opcoes(long empresaId, String empresaNome, List<String> estados, List<Opcao> marcas, List<Opcao> recomendacoes) {}
    public record Resultado(String empresa, String periodo, List<Linha> linhas) {}

    public record Linha(
            Long id,
            String tipoPessoa,
            String nome,
            String documento,
            String situacao,
            String genero,
            String aniversario,
            String cadastro,
            String estado,
            String cidade,
            String marca,
            String modelo) {
        Map<String, Object> paraMapa() {
            Map<String, Object> mapa = new HashMap<>();
            mapa.put("tipoPessoa", tipoPessoa);
            mapa.put("nome", nome);
            mapa.put("documento", documento);
            mapa.put("situacao", situacao);
            mapa.put("genero", genero);
            mapa.put("aniversario", aniversario);
            mapa.put("cadastro", cadastro);
            mapa.put("estado", estado);
            mapa.put("cidade", cidade);
            mapa.put("marca", marca);
            mapa.put("modelo", modelo);
            return mapa;
        }
    }
}
