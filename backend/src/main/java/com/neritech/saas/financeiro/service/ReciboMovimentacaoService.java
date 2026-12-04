package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.dto.FluxoCaixaResponse;
import com.neritech.saas.financeiro.dto.ReciboEmBrancoRequest;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ReciboMovimentacaoService {
    private final FluxoCaixaService fluxoCaixa;
    private final JasperRelatorioService jasper;
    private final JdbcTemplate jdbc;

    public byte[] reciboOficina(Long empresaId, Long movimentoId) {
        FluxoCaixaResponse movimento = fluxoCaixa.findById(movimentoId, empresaId);
        Map<String, Object> p = parametrosBase(empresaId, movimento);
        return jasper.gerarRelatorioPdf("recibo_movimento_oficina", p, List.of(Map.of()));
    }

    public byte[] reciboDuasVias(Long empresaId, Long movimentoId, Long funcionarioId,
            boolean exibirCpfFuncionario, boolean usarNomeEmpresa) {
        FluxoCaixaResponse movimento = fluxoCaixa.findById(movimentoId, empresaId);
        Map<String, Object> p = parametrosBase(empresaId, movimento);
        Map<String, Object> funcionario = usarNomeEmpresa ? Map.of()
                : primeiroOuVazio(jdbc.queryForList("select nome_completo as nome, coalesce(cpf, '') as documento from funcionarios where id = ? and empresa_id = ?", funcionarioId, empresaId));
        if (!usarNomeEmpresa && funcionario.isEmpty()) {
            throw new jakarta.persistence.EntityNotFoundException("Funcionário não encontrado para esta empresa.");
        }
        p.put("FUNCIONARIO_NOME", usarNomeEmpresa ? p.get("EMPRESA_NOME") : funcionario.getOrDefault("nome", ""));
        p.put("FUNCIONARIO_DOCUMENTO", exibirCpfFuncionario ? funcionario.getOrDefault("documento", "") : "");
        return jasper.gerarRelatorioPdf("recibo_movimento_duas_vias", p,
                List.of(Map.of("VIA", "VIA DO CLIENTE"), Map.of("VIA", "VIA DA EMPRESA")));
    }

    public byte[] reciboEmBranco(Long empresaId, ReciboEmBrancoRequest request) {
        validarDocumentoBrasileiro(request.documentoPagador(), "CPF/CNPJ do pagador");
        validarDocumentoBrasileiro(request.documentoRecebedor(), "CPF/CNPJ do recebedor");
        Map<String, Object> p = empresa(empresaId);
        p.put("NUMERO_RECIBO", texto(request.numeroRecibo()));
        p.put("DATA_PAGAMENTO", data(request.dataPagamento() == null ? java.time.LocalDate.now() : request.dataPagamento()));
        p.put("PAGADOR", texto(request.pagador())); p.put("DOCUMENTO_PAGADOR", texto(request.documentoPagador()));
        p.put("RECEBEDOR", texto(request.recebedor())); p.put("DOCUMENTO_RECEBEDOR", texto(request.documentoRecebedor()));
        p.put("VALOR_BRUTO", dinheiro(request.valorBruto())); p.put("AJUSTE_LABEL", texto(request.ajusteLabel()));
        p.put("AJUSTE_VALOR", dinheiro(request.ajusteValor())); p.put("TOTAL_RECEBIDO", dinheiro(request.totalRecebido()));
        p.put("REFERENTE", texto(request.referente())); p.put("IDENTIFICADO_POR", texto(request.identificadoPor()));
        p.put("PLANO_CONTAS", texto(request.planoContas())); p.put("NATUREZA", texto(request.natureza()));
        p.put("TIPO_DOCUMENTO", texto(request.tipoDocumento())); p.put("CONTA", texto(request.conta()));
        p.put("ASSINATURA", texto(request.assinatura()));
        return jasper.gerarRelatorioPdf("recibo_movimento_em_branco", p, List.of(Map.of("VIA", "VIA DO CLIENTE"), Map.of("VIA", "VIA DA EMPRESA")));
    }

    private Map<String, Object> parametrosBase(Long empresaId, FluxoCaixaResponse movimento) {
        Map<String, Object> p = empresa(empresaId);
        p.put("NUMERO_RECIBO", movimento.id().toString());
        LocalDateTime emissao = movimento.createdAt() == null ? LocalDateTime.now() : movimento.createdAt();
        p.put("EMITIDO_EM", emissao.format(DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm:ss")));
        p.put("DATA_PAGAMENTO", data(movimento.dataMovimento()));
        p.put("DESCRICAO", texto(movimento.descricao())); p.put("DOCUMENTO", texto(movimento.documentoNumero()));
        p.put("PLANO_CONTAS", texto(movimento.planoContasNome())); p.put("NATUREZA", movimento.tipoMovimentacao() == null ? "" : movimento.tipoMovimentacao().name());
        p.put("TIPO_DOCUMENTO", texto(movimento.tipoDocumentoNome())); p.put("CONTA", texto(movimento.contaBancariaNome()));
        p.put("VALOR", dinheiro(movimento.valor())); p.put("TARIFA", dinheiro(movimento.tarifa()));
        p.put("PAGADOR", favorecido(movimento, empresaId)); p.put("DOCUMENTO_PAGADOR", documentoFavorecido(movimento, empresaId));
        p.put("RECEBEDOR", texto(p.get("EMPRESA_NOME"))); p.put("DOCUMENTO_RECEBEDOR", texto(p.get("EMPRESA_DOCUMENTO")));
        p.put("REFERENTE", texto(movimento.descricao())); p.put("IDENTIFICADO_POR", texto(movimento.descricao()));
        p.put("ASSINATURA", ""); p.put("VALOR_BRUTO", dinheiro(movimento.valor()));
        p.put("AJUSTE_LABEL", "Desconto/Acréscimo"); p.put("AJUSTE_VALOR", "0,00"); p.put("TOTAL_RECEBIDO", dinheiro(movimento.valor()));
        return p;
    }

    private Map<String, Object> empresa(Long empresaId) {
        Map<String, Object> p = new HashMap<>();
        Map<String, Object> row = primeiroOuVazio(jdbc.queryForList("select coalesce(nullif(nome_fantasia,''), razao_social) as nome, coalesce(cnpj,'') as documento, coalesce(telefone,'') as telefone from empresa where id = ?", empresaId));
        p.put("EMPRESA_NOME", texto(row.getOrDefault("nome", "")));
        p.put("EMPRESA_DOCUMENTO", texto(row.getOrDefault("documento", "")));
        p.put("EMPRESA_TELEFONE", texto(row.getOrDefault("telefone", "")));
        Map<String, Object> endereco = primeiroOuVazio(jdbc.queryForList("select concat_ws(', ', logradouro, numero, bairro, cidade || '/' || estado) as endereco from enderecos_empresa where empresa_id = ? and ativo = true order by principal desc limit 1", empresaId));
        p.put("EMPRESA_ENDERECO", texto(endereco.getOrDefault("endereco", "")));
        return p;
    }

    private String favorecido(FluxoCaixaResponse m, Long empresaId) {
        if (m.funcionarioId() != null) return consulta("select nome_completo from funcionarios where id = ? and empresa_id = ?", m.funcionarioId(), empresaId);
        if (m.clienteId() != null) return consulta("select coalesce(nullif(nome_fantasia,''), nome_completo) from cliente where id = ? and empresa_id = ?", m.clienteId(), empresaId);
        if (m.fornecedorId() != null) return consulta("select coalesce(nullif(nome_fantasia,''), razao_social) from fornecedores where id = ? and empresa_id = ?", m.fornecedorId(), empresaId);
        return "";
    }

    private String documentoFavorecido(FluxoCaixaResponse m, Long empresaId) {
        if (m.funcionarioId() != null) return consulta("select coalesce(cpf,'') from funcionarios where id = ? and empresa_id = ?", m.funcionarioId(), empresaId);
        if (m.clienteId() != null) return consulta("select coalesce(cpf, cnpj, '') from cliente where id = ? and empresa_id = ?", m.clienteId(), empresaId);
        if (m.fornecedorId() != null) return consulta("select coalesce(cnpj, cpf, '') from fornecedores where id = ? and empresa_id = ?", m.fornecedorId(), empresaId);
        return "";
    }

    private String consulta(String sql, Long id, Long empresaId) {
        List<String> rows = jdbc.query(sql, (rs, n) -> rs.getString(1), id, empresaId);
        return rows.isEmpty() ? "" : texto(rows.get(0));
    }

    private void validarDocumentoBrasileiro(String documento, String campo) {
        if (documento == null || documento.isBlank()) return;
        boolean valido = documento.matches(".*[a-zA-Z].*") || documento.replaceAll("\\D", "").length() == 14
                ? com.neritech.saas.util.DocumentoValidator.isValidCnpj(documento)
                : com.neritech.saas.util.DocumentoValidator.isValidCpf(documento);
        if (!valido) throw new IllegalArgumentException(campo + " inválido.");
    }

    private static Map<String, Object> primeiroOuVazio(List<Map<String, Object>> rows) { return rows.isEmpty() ? Map.of() : rows.get(0); }
    private static String texto(Object value) { return value == null ? "" : String.valueOf(value); }
    private static String dinheiro(BigDecimal value) { return (value == null ? BigDecimal.ZERO : value).setScale(2, java.math.RoundingMode.HALF_UP).toPlainString(); }
    private static String data(java.time.temporal.TemporalAccessor value) { return value == null ? "" : DateTimeFormatter.ofPattern("dd/MM/yyyy").format(value); }
}
