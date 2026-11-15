package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.dto.ContasPagarResponse;
import com.neritech.saas.relatorios.service.JasperRelatorioService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ComprovanteContaPagarService {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final ContasPagarService contasPagarService;
    private final JasperRelatorioService jasper;
    private final JdbcTemplate jdbc;

    public byte[] gerar(Long empresaId, Long contaId) {
        ContasPagarResponse conta = contasPagarService.findById(contaId, empresaId);
        Map<String, Object> p = new HashMap<>();
        var empresa = jdbc.queryForMap("select coalesce(nome_fantasia, razao_social) as nome, cnpj from empresa where id = ?", empresaId);
        p.put("EMPRESA_NOME", empresa.get("nome") == null ? "" : empresa.get("nome").toString());
        p.put("EMPRESA_DOCUMENTO", String.valueOf(empresa.getOrDefault("cnpj", "")));
        p.put("TITULO", "Comprovante de parcela a pagar");
        p.put("EMITIDO_EM", (conta.createdAt() == null ? LocalDateTime.now() : conta.createdAt()).format(DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm")));
        List<ContasPagarResponse> parcelas = conta.grupoId() == null ? List.of(conta) : contasPagarService.listarGrupo(conta.grupoId(), empresaId);
        parcelas = parcelas.stream().sorted(java.util.Comparator.comparing(ContasPagarResponse::dataVencimento)).toList();
        int indice = Math.max(0, parcelas.indexOf(conta)) + 1;
        p.put("CONTA_PARCELA", indice + "/" + String.format("%02d", parcelas.size()));
        p.put("SITUACAO", conta.status() == null ? "Aberta" : switch (conta.status()) {
            case PAGO -> "Paga";
            case CANCELADO -> "Cancelada";
            default -> "Aberta";
        });
        p.put("TIPO_DOCUMENTO", conta.tipoDocumentoId() == null ? "" : jdbc.queryForObject("select descricao from fin_tipos_documento where id = ? and empresa_id = ?", String.class, conta.tipoDocumentoId(), empresaId));
        p.put("DATA_EMISSAO", data(conta.dataEmissao()));
        p.put("DATA_VENCIMENTO", data(conta.dataVencimento()));
        p.put("FAVORECIDO", favorecido(conta, empresaId, false));
        p.put("FAVORECIDO_DOCUMENTO", favorecido(conta, empresaId, true));
        p.put("DESCRICAO", conta.descricao());
        p.put("VALOR", dinheiro(conta.valorOriginal()));
        BigDecimal ajuste = conta.valorAcrescimoDesconto() == null ? BigDecimal.ZERO : conta.valorAcrescimoDesconto();
        p.put("MOSTRAR_AJUSTE", ajuste.signum() != 0);
        p.put("AJUSTE_LABEL", ajuste.signum() < 0 ? "Desconto" : "Acréscimo");
        p.put("AJUSTE_VALOR", dinheiro(ajuste.abs()));
        p.put("VALOR_LIQUIDO", dinheiro((conta.valorOriginal() == null ? BigDecimal.ZERO : conta.valorOriginal()).add(ajuste)));
        return jasper.gerarRelatorioPdf("comprovante_conta_pagar", p, List.of(Map.of()));
    }

    private String favorecido(ContasPagarResponse conta, Long empresaId, boolean documento) {
        if ("FUNCIONARIO".equals(conta.tipoFavorecido()) && conta.funcionarioId() != null) {
            String campo = documento ? "cpf" : "nome_completo";
            return jdbc.queryForObject("select " + campo + " from funcionarios where id = ? and empresa_id = ?", String.class, conta.funcionarioId(), empresaId);
        }
        if (conta.fornecedorId() == null) return "";
        String campo = documento ? "coalesce(cpf, cnpj)" : "coalesce(nullif(nome_fantasia, ''), razao_social)";
        return jdbc.queryForObject("select " + campo + " from fornecedores where id = ? and empresa_id = ?", String.class, conta.fornecedorId(), empresaId);
    }

    private static String data(LocalDate valor) { return valor == null ? "" : valor.format(DATA); }
    private static String dinheiro(BigDecimal valor) { return (valor == null ? BigDecimal.ZERO : valor).setScale(2, java.math.RoundingMode.HALF_UP).toPlainString(); }
}
