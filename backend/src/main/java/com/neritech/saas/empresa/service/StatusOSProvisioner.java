package com.neritech.saas.empresa.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StatusOSProvisioner {
    private final JdbcTemplate jdbc;

    public StatusOSProvisioner(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public void provisionar(long empresaId) {
        if (empresaId <= 0) throw new IllegalArgumentException("A empresa deve ser válida para provisionar os status de OS.");
        jdbc.update("""
                insert into status_os (empresa_id, nome, codigo, cor_identificacao, ordem_exibicao,
                                       sistema, finaliza_os, cancela_os)
                select ?, nome, codigo, cor, ordem, true, finaliza, cancela
                from (values
                    ('Aberta', 'ABERTA', '#3B82F6', 1, false, false),
                    ('Em Diagnóstico', 'DIAGNOSTICO', '#F59E0B', 2, false, false),
                    ('Aguardando Aprovação', 'AGUARDANDO_APROVACAO', '#EF4444', 3, false, false),
                    ('Aprovada', 'APROVADA', '#10B981', 4, false, false),
                    ('Em Execução', 'EM_EXECUCAO', '#8B5CF6', 5, false, false),
                    ('Aguardando Peças', 'AGUARDANDO_PECAS', '#F97316', 6, false, false),
                    ('Concluída', 'CONCLUIDA', '#059669', 7, true, false),
                    ('Entregue', 'ENTREGUE', '#047857', 8, true, false),
                    ('Cancelada', 'CANCELADA', '#DC2626', 9, false, true),
                    ('Pronto para retirada', 'PRONTO_RETIRADA', '#0F766E', 10, false, false)
                ) as status(nome, codigo, cor, ordem, finaliza, cancela)
                on conflict (empresa_id, codigo) do nothing
                """, empresaId);
    }
}
