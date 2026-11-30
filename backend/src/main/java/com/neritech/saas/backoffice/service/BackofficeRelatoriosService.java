package com.neritech.saas.backoffice.service;

import com.neritech.saas.backoffice.dto.BackofficeRelatoriosResumo;
import com.neritech.saas.backoffice.security.BackofficeIdentity;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;
import java.util.List;

@Service
@RequiredArgsConstructor
public class BackofficeRelatoriosService {
    private final JdbcTemplate banco;

    @Transactional(readOnly = true)
    public BackofficeRelatoriosResumo resumir() {
        List<BackofficeRelatoriosResumo.EmpresaSituacao> empresas = banco.query("""
                select case when ativo then 'ATIVA' else 'INATIVA' end situacao, count(*) quantidade
                from empresa group by ativo order by ativo desc
                """, (rs, row) -> new BackofficeRelatoriosResumo.EmpresaSituacao(
                rs.getString("situacao"), rs.getLong("quantidade")));

        List<BackofficeRelatoriosResumo.AssinaturaPlano> assinaturas = banco.query("""
                with ultima_assinatura as (
                    select distinct on (a.empresa_id) a.empresa_id, a.plano_id, a.status
                    from assinaturas_empresas a
                    order by a.empresa_id, a.data_fim desc, a.id desc
                )
                select coalesce(p.nome, 'Sem plano') plano, coalesce(a.status, 'SEM_ASSINATURA') situacao,
                       count(*) quantidade
                from ultima_assinatura a left join planos_assinatura p on p.id=a.plano_id
                group by coalesce(p.nome, 'Sem plano'), coalesce(a.status, 'SEM_ASSINATURA')
                order by plano, situacao
                """, (rs, row) -> new BackofficeRelatoriosResumo.AssinaturaPlano(
                rs.getString("plano"), rs.getString("situacao"), rs.getLong("quantidade")));

        List<BackofficeRelatoriosResumo.ReceitaMensal> receita = banco.query("""
                select date_trunc('month', pago_em at time zone 'America/Fortaleza')::date competencia, moeda,
                       count(*) pagamentos, sum(valor) recebido
                from pagamentos_assinaturas
                where status='PAGO'
                  and pago_em >= ((date_trunc('month', current_timestamp at time zone 'America/Fortaleza') - interval '11 months')
                                  at time zone 'America/Fortaleza')
                  and pago_em < ((date_trunc('month', current_timestamp at time zone 'America/Fortaleza') + interval '1 month')
                                 at time zone 'America/Fortaleza')
                group by date_trunc('month', pago_em at time zone 'America/Fortaleza')::date, moeda
                order by competencia, moeda
                """, (rs, row) -> new BackofficeRelatoriosResumo.ReceitaMensal(
                rs.getDate("competencia").toLocalDate(), rs.getString("moeda"), rs.getLong("pagamentos"),
                rs.getBigDecimal("recebido")));

        List<BackofficeRelatoriosResumo.CatalogoTipo> catalogo = banco.query("""
                select t.nome tipo_veiculo, count(distinct m.id) marcas, count(distinct mo.id) modelos,
                       count(distinct v.id) versoes, count(distinct am.id) anos_modelo,
                       count(distinct i.id) filter (where i.status='APROVADA') imagens_aprovadas
                from catalogo_tipos_veiculo t
                left join catalogo_marcas m on m.tipo_veiculo_id=t.id
                left join catalogo_modelos mo on mo.marca_id=m.id
                left join catalogo_versoes v on v.modelo_id=mo.id
                left join catalogo_anos_modelo am on am.modelo_id=mo.id
                left join catalogo_imagens i on i.modelo_id=mo.id
                group by t.id, t.nome order by t.nome
                """, (rs, row) -> new BackofficeRelatoriosResumo.CatalogoTipo(
                rs.getString("tipo_veiculo"), rs.getLong("marcas"), rs.getLong("modelos"),
                rs.getLong("versoes"), rs.getLong("anos_modelo"), rs.getLong("imagens_aprovadas")));

        return new BackofficeRelatoriosResumo(empresas, assinaturas, receita, catalogo, false);
    }

    @Transactional
    public void registrarExportacao(String secao, BackofficeIdentity administrador) {
        if (administrador == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão administrativa inválida.");
        if (administrador.permissoes() == null || !administrador.permissoes().contains("relatorios.visualizar")) {
            throw new AccessDeniedException("A permissão de relatórios é obrigatória.");
        }
        String categoria = secao == null ? "" : secao.trim().toUpperCase(Locale.ROOT);
        if (!List.of("EMPRESAS", "ASSINATURAS", "RECEITA", "CATALOGO").contains(categoria)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Seção de relatório inválida.");
        }
        banco.update("""
                insert into auditoria_backoffice (administrador_id, acao, recurso, recurso_id, resultado, justificativa)
                values (?, 'EXPORTAR_RELATORIO_CSV', 'RELATORIO_AGREGADO', ?, 'SUCESSO',
                        'Exportação de dados agregados; sem dados pessoais de clientes.')
                """, administrador.id(), categoria);
    }
}
