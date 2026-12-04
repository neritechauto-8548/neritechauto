package com.neritech.saas.importacoes.service;

import com.neritech.saas.common.tenancy.TenantAccess;
import com.neritech.saas.gestaoUsuarios.service.UsuarioService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ImportacaoExecucaoService {
    private final JdbcTemplate jdbc;
    private final UsuarioService usuarios;

    public ImportacaoExecucaoService(JdbcTemplate jdbc, UsuarioService usuarios) {
        this.jdbc = jdbc;
        this.usuarios = usuarios;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public long iniciar(String tipo, String nomeArquivo, int quantidadeSolicitada) {
        var usuario = usuarios.getCurrentUser();
        String nomeSeguro = sanitizarNomeArquivo(nomeArquivo);
        return jdbc.queryForObject("""
            insert into importacoes_execucoes
                (empresa_id, usuario_id, tipo_importacao, nome_arquivo, status, quantidade_solicitada)
            values (?, ?, ?, ?, 'EM_ANDAMENTO', ?)
            returning id
            """, Long.class, TenantAccess.requireCurrent(), usuario.getId(), tipo,
                nomeSeguro, Math.max(0, quantidadeSolicitada));
    }

    /** Participa da transação da importação para que resultado e dados persistam juntos. */
    @Transactional
    public void concluir(long execucaoId, int quantidadeImportada) {
        int alterados = jdbc.update("""
            update importacoes_execucoes
               set status='CONCLUIDA', quantidade_importada=?, fim=current_timestamp, mensagem_segura=null
             where id=? and empresa_id=? and usuario_id=? and status='EM_ANDAMENTO'
            """, Math.max(0, quantidadeImportada), execucaoId, TenantAccess.requireCurrent(), usuarios.getCurrentUser().getId());
        if (alterados != 1) throw new IllegalStateException("Não foi possível concluir o histórico da importação.");
    }

    /** Registra rejeição fora da transação que será revertida, sem copiar dados de arquivo nem exceções. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void rejeitar(long execucaoId) {
        jdbc.update("""
            update importacoes_execucoes
               set status='REJEITADA', quantidade_importada=0, fim=current_timestamp,
                   mensagem_segura='Lote rejeitado. Nenhum registro foi gravado.'
             where id=? and empresa_id=? and usuario_id=? and status='EM_ANDAMENTO'
            """, execucaoId, TenantAccess.requireCurrent(), usuarios.getCurrentUser().getId());
    }

    private static String sanitizarNomeArquivo(String nome) {
        if (nome == null || nome.isBlank()) return "Importacao.csv";
        String base = nome.replace('\\', '/');
        base = base.substring(base.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}]", "").trim();
        if (base.isEmpty() || base.equals(".") || base.equals("..")) return "Importacao.csv";
        return base.length() > 255 ? base.substring(0, 255) : base;
    }
}
