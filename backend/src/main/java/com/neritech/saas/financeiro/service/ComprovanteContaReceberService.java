package com.neritech.saas.financeiro.service;

import com.neritech.saas.financeiro.dto.ContasReceberResponse;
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
public class ComprovanteContaReceberService {
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final ContasReceberService contasReceber;
    private final JasperRelatorioService jasper;
    private final JdbcTemplate jdbc;

    public byte[] gerar(Long empresaId, Long contaId) {
        ContasReceberResponse conta = contasReceber.findById(contaId, empresaId);
        Map<String, Object> p = new HashMap<>();
        var empresa = jdbc.queryForMap("select coalesce(nome_fantasia, razao_social) as nome, cnpj from empresa where id = ?", empresaId);
        p.put("EMPRESA_NOME", String.valueOf(empresa.getOrDefault("nome", "")));
        p.put("EMPRESA_DOCUMENTO", String.valueOf(empresa.getOrDefault("cnpj", "")));
        p.put("TITULO", "Comprovante de parcela a receber");
        p.put("EMITIDO_EM", (conta.createdAt() == null ? LocalDateTime.now() : conta.createdAt()).format(DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm")));
        List<ContasReceberResponse> parcelas = contasReceber.listarGrupo(empresaId, conta.id());
        if (parcelas.isEmpty()) parcelas = List.of(conta);
        parcelas = parcelas.stream().sorted(java.util.Comparator.comparing(ContasReceberResponse::dataVencimento)).toList();
        int indice = 1;
        for (int i = 0; i < parcelas.size(); i++) if (parcelas.get(i).id().equals(conta.id())) { indice = i + 1; break; }
        p.put("CONTA_PARCELA", indice + "/" + String.format("%02d", parcelas.size()));
        p.put("SITUACAO", conta.status() == null ? "Aberta" : switch (conta.status()) { case PAGO -> "Recebida"; case CANCELADO -> "Cancelada"; default -> "Aberta"; });
        p.put("TIPO_DOCUMENTO", conta.tipoDocumentoNome() == null ? "" : conta.tipoDocumentoNome());
        p.put("DATA_EMISSAO", data(conta.dataEmissao())); p.put("DATA_VENCIMENTO", data(conta.dataVencimento()));
        p.put("FAVORECIDO", nomeFavorecido(conta, empresaId)); p.put("FAVORECIDO_DOCUMENTO", documentoFavorecido(conta, empresaId));
        p.put("DESCRICAO", conta.descricao());
        BigDecimal valor = nz(conta.valorOriginal()); BigDecimal ajuste = nz(conta.valorAcrescimoDesconto()); BigDecimal tarifa = nz(conta.valorTarifa());
        p.put("VALOR", dinheiro(valor)); p.put("MOSTRAR_AJUSTE", ajuste.signum() != 0);
        p.put("AJUSTE_LABEL", ajuste.signum() < 0 ? "Desconto" : "Acréscimo"); p.put("AJUSTE_VALOR", dinheiro(ajuste.abs()));
        p.put("TARIFA", dinheiro(tarifa)); p.put("VALOR_LIQUIDO", dinheiro(valor.add(ajuste).subtract(tarifa)));
        return jasper.gerarRelatorioPdf("comprovante_conta_receber", p, List.of(Map.of()));
    }

    private String nomeFavorecido(ContasReceberResponse conta, Long empresaId) {
        if ("SEGURADORA".equals(conta.tipoFavorecido()) && conta.seguradoraId() != null)
            return jdbc.queryForObject("select coalesce(nullif(nome_fantasia,''), razao_social) from seguradoras where id = ? and empresa_id = ?", String.class, conta.seguradoraId(), empresaId);
        if (conta.clienteId() == null) return "";
        return jdbc.queryForObject("select coalesce(nullif(nome_fantasia,''), nome_completo) from cliente where id = ? and empresa_id = ?", String.class, conta.clienteId(), empresaId);
    }

    private String documentoFavorecido(ContasReceberResponse conta, Long empresaId) {
        if ("SEGURADORA".equals(conta.tipoFavorecido()) && conta.seguradoraId() != null)
            return jdbc.queryForObject("select coalesce(cnpj,'') from seguradoras where id = ? and empresa_id = ?", String.class, conta.seguradoraId(), empresaId);
        if (conta.clienteId() == null) return "";
        return jdbc.queryForObject("select coalesce(cpf, cnpj, '') from cliente where id = ? and empresa_id = ?", String.class, conta.clienteId(), empresaId);
    }
    private static BigDecimal nz(BigDecimal v) { return v == null ? BigDecimal.ZERO : v; }
    private static String dinheiro(BigDecimal v) { return nz(v).setScale(2, java.math.RoundingMode.HALF_UP).toPlainString(); }
    private static String data(LocalDate v) { return v == null ? "" : v.format(DATA); }
}
