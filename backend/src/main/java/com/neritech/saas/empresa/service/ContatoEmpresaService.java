package com.neritech.saas.empresa.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.empresa.dto.ContatoEmpresaRequest;
import com.neritech.saas.common.exception.BusinessException;
import com.neritech.saas.util.EmailEmpresaValidator;
import com.neritech.saas.util.TelefoneBrasilValidator;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class ContatoEmpresaService {
    private final JdbcTemplate banco;
    private final EmpresaAlteracaoService auditoria;

    public ContatoEmpresaService(JdbcTemplate banco, EmpresaAlteracaoService auditoria) {
        this.banco = banco;
        this.auditoria = auditoria;
    }

    @Transactional(readOnly = true)
    public List<ContatoEmpresaRequest> listar(Long empresaId) {
        TenantAccess.require(empresaId);
        return banco.query("select tipo_contato, contato from contatos_empresa where empresa_id=? order by ordem,id",
                (rs, linha) -> new ContatoEmpresaRequest(rs.getString("tipo_contato"), rs.getString("contato")), empresaId);
    }

    @Transactional
    public void substituir(Long empresaId, List<ContatoEmpresaRequest> contatos) {
        TenantAccess.require(empresaId);
        List<ContatoEmpresaRequest> anteriores = listar(empresaId);
        List<ContatoEmpresaRequest> normalizados = normalizarContatos(contatos, anteriores);
        banco.update("delete from contatos_empresa where empresa_id=?", empresaId);
        for (int ordem = 0; ordem < normalizados.size(); ordem++) {
            ContatoEmpresaRequest contato = normalizados.get(ordem);
            banco.update("insert into contatos_empresa(empresa_id,tipo_contato,contato,ordem) values(?,?,?,?)",
                    empresaId, contato.tipoContato(), contato.contato().trim(), ordem);
        }
        Map<String, Object> antes = new LinkedHashMap<>();
        antes.put("contatos", resumoContatos(anteriores));
        Map<String, Object> depois = new LinkedHashMap<>();
        depois.put("contatos", resumoContatos(normalizados));
        auditoria.registrar(empresaId, "contatos_empresa", empresaId, null, antes, depois);
    }

    private static List<ContatoEmpresaRequest> normalizarContatos(List<ContatoEmpresaRequest> contatos,
            List<ContatoEmpresaRequest> anteriores) {
        if (contatos == null) return List.of();
        if (contatos.size() > 30) throw new BusinessException("A empresa pode ter no máximo 30 contatos.");
        List<ContatoEmpresaRequest> resultado = new java.util.ArrayList<>();
        for (ContatoEmpresaRequest recebido : contatos) {
            if (recebido == null || recebido.tipoContato() == null || recebido.contato() == null) {
                throw new BusinessException("Cada contato precisa de tipo e valor.");
            }
            String tipo = recebido.tipoContato().trim().toUpperCase(java.util.Locale.ROOT);
            String valorOriginal = recebido.contato().trim();
            String valor = valorOriginal;
            if (valor.isEmpty()) throw new BusinessException("Preencha ou remova cada contato antes de salvar.");
            if (valor.length() > 160) throw new BusinessException("O contato excede 160 caracteres.");

            ContatoEmpresaRequest existente = anteriores.stream()
                    .filter(item -> mesmaChave(item, tipo, valorOriginal)).findFirst().orElse(null);
            if (existente != null) {
                // Preserva registros legados não alterados; um campo antigo não pode
                // impedir a edição de outro dado da empresa.
                resultado.add(existente);
                continue;
            }

            try {
                if ("EMAIL".equals(tipo)) {
                    valor = EmailEmpresaValidator.normalizarOpcional(valor, 160);
                } else if ("TELEFONE".equals(tipo)) {
                    valor = TelefoneBrasilValidator.normalizar(valor);
                } else {
                    throw new IllegalArgumentException("O tipo de contato é inválido.");
                }
            } catch (IllegalArgumentException invalido) {
                throw new BusinessException(invalido.getMessage());
            }
            resultado.add(new ContatoEmpresaRequest(tipo, valor));
        }
        return List.copyOf(resultado);
    }

    private static boolean mesmaChave(ContatoEmpresaRequest antigo, String tipo, String valor) {
        if (antigo == null || antigo.tipoContato() == null || antigo.contato() == null) return false;
        if (!tipo.equalsIgnoreCase(antigo.tipoContato())) return false;
        String chaveAntiga = chaveValor(tipo, antigo.contato());
        String chaveNova = chaveValor(tipo, valor);
        return chaveAntiga.equals(chaveNova);
    }

    private static String chaveValor(String tipo, String valor) {
        return "TELEFONE".equalsIgnoreCase(tipo)
                ? valor.replaceAll("\\D", "") : valor.trim().toLowerCase(java.util.Locale.ROOT);
    }

    private static Map<String, Object> resumoContatos(List<ContatoEmpresaRequest> contatos) {
        long emails = contatos.stream().filter(c -> "EMAIL".equals(c.tipoContato())).count();
        long telefones = contatos.stream().filter(c -> "TELEFONE".equals(c.tipoContato())).count();
        return Map.of("quantidadeEmail", emails, "quantidadeTelefone", telefones);
    }
}
