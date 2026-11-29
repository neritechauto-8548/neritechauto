package com.neritech.saas.empresa.service;

import com.neritech.saas.common.mail.EmailService;
import com.neritech.saas.gestaoUsuarios.domain.Usuario;
import com.neritech.saas.gestaoUsuarios.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Comparator;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class NotificacaoAssinaturaDispatcher {
    private static final Set<String> EVENTOS_EMAIL = Set.of("TESTE_PROXIMO_VENCIMENTO", "TESTE_ENCERRADO",
            "PAGAMENTO_CONFIRMADO", "PAGAMENTO_RECUSADO", "PLANO_ALTERADO",
            "ASSINATURA_CANCELADA", "ASSINATURA_REATIVADA");
    private final JdbcTemplate jdbc;
    private final UsuarioRepository usuarios;
    private final EmailService email;

    @Transactional
    public int despacharPendentes() {
        List<NotificacaoPendente> pendentes = jdbc.query("""
                SELECT id, empresa_id, usuario_id, evento, referencia
                FROM notificacoes_assinatura
                WHERE estado = 'PENDENTE' AND canal = 'SISTEMA'
                ORDER BY criado_em, id
                LIMIT 100
                FOR UPDATE SKIP LOCKED
                """, (rs, rowNum) -> new NotificacaoPendente(
                rs.getLong("id"), rs.getLong("empresa_id"),
                (Long) rs.getObject("usuario_id"), rs.getString("evento"), rs.getString("referencia")));

        int despachadas = 0;
        for (NotificacaoPendente pendente : pendentes) {
            List<Usuario> destinatarios = destinatarios(pendente);

            if (destinatarios.isEmpty()) {
                continue;
            }

            ConteudoNotificacao conteudo = conteudoPara(pendente.evento());
            for (Usuario destinatario : destinatarios) {
                jdbc.update("""
                        INSERT INTO com_notificacoes_sistema
                            (empresa_id, usuario_destinatario_id, tipo_notificacao, categoria, titulo,
                             mensagem, dados_contexto, link_acao, texto_botao_acao, prioridade,
                             exige_confirmacao, lida, confirmada, enviar_email, enviar_sms, enviar_push,
                             origem_sistema, chave_idempotencia, data_cadastro, versao)
                        VALUES (?, ?, ?, 'ASSINATURA', ?, ?, ?, '/configuracoes/assinatura',
                                'Ver assinatura', ?, false, false, false, false, false, false,
                                'ASSINATURA', ?, CURRENT_TIMESTAMP, 0)
                        ON CONFLICT (chave_idempotencia) WHERE chave_idempotencia IS NOT NULL DO NOTHING
                        """, pendente.empresaId(), destinatario.getId(), conteudo.tipo(),
                        conteudo.titulo(), conteudo.mensagem(), pendente.evento(), conteudo.prioridade(),
                        "assinatura:" + pendente.id() + ":usuario:" + destinatario.getId());
            }

            jdbc.update("""
                    UPDATE notificacoes_assinatura
                    SET estado = 'ENVIADA', enviado_em = CURRENT_TIMESTAMP
                    WHERE id = ? AND estado = 'PENDENTE'
                    """, pendente.id());
            if (EVENTOS_EMAIL.contains(pendente.evento())) {
                jdbc.update("""
                        INSERT INTO notificacoes_assinatura (empresa_id, usuario_id, evento, referencia, canal, estado)
                        VALUES (?, ?, ?, ?, 'EMAIL', 'PENDENTE') ON CONFLICT DO NOTHING
                        """, pendente.empresaId(), pendente.usuarioId(), pendente.evento(),
                        pendente.referencia() == null ? "notificacao-" + pendente.id() : pendente.referencia());
            }
            despachadas++;
        }
        return despachadas;
    }

    @Transactional
    public void despacharEmailsPendentes() {
        if (!email.isPasswordResetConfigured()) return;
        var pendentes = jdbc.query("""
                SELECT id, empresa_id, usuario_id, evento, referencia FROM notificacoes_assinatura
                WHERE canal = 'EMAIL' AND estado = 'PENDENTE' AND proxima_tentativa_em <= CURRENT_TIMESTAMP
                ORDER BY proxima_tentativa_em, id LIMIT 10 FOR UPDATE SKIP LOCKED
                """, (rs, linha) -> new NotificacaoPendente(rs.getLong("id"), rs.getLong("empresa_id"),
                (Long) rs.getObject("usuario_id"), rs.getString("evento"), rs.getString("referencia")));
        for (var pendente : pendentes) {
            var destinatario = destinatarios(pendente).stream()
                    .filter(usuario -> usuario.getEmail() != null && !usuario.getEmail().isBlank())
                    .min(Comparator.comparing(Usuario::getId));
            try {
                if (destinatario.isEmpty()) {
                    registrarFalhaEmail(pendente.id());
                    continue;
                }
                var conteudo = conteudoPara(pendente.evento());
                email.sendSubscriptionNotice(destinatario.get().getEmail(), conteudo.titulo(), conteudo.mensagem());
                jdbc.update("""
                        UPDATE notificacoes_assinatura SET estado = 'ENVIADA', enviado_em = CURRENT_TIMESTAMP
                        WHERE id = ?
                        """, pendente.id());
            } catch (org.springframework.mail.MailException falha) {
                registrarFalhaEmail(pendente.id());
            }
        }
    }

    private List<Usuario> destinatarios(NotificacaoPendente pendente) {
        if (pendente.usuarioId() == null) return usuarios.findAdministradoresAtivosDaEmpresa(pendente.empresaId());
        return usuarios.findByIdAndEmpresaId(pendente.usuarioId(), pendente.empresaId())
                .filter(u -> Boolean.TRUE.equals(u.getAtivo()) && !Boolean.TRUE.equals(u.getBloqueado()))
                .map(List::of).orElseGet(List::of);
    }

    private void registrarFalhaEmail(Long id) {
        jdbc.update("""
                UPDATE notificacoes_assinatura
                SET tentativas_email = tentativas_email + 1,
                    proxima_tentativa_em = CURRENT_TIMESTAMP + INTERVAL '15 minutes',
                    estado = CASE WHEN tentativas_email >= 4 THEN 'FALHA' ELSE 'PENDENTE' END
                WHERE id = ?
                """, id);
    }

    private ConteudoNotificacao conteudoPara(String evento) {
        return switch (evento == null ? "" : evento) {
            case "CADASTRO_INICIADO" -> new ConteudoNotificacao("INFO", "Cadastro iniciado",
                    "O cadastro da oficina foi iniciado. Conclua as verificações para ativar o acesso.", "NORMAL");
            case "EMAIL_CONFIRMADO" -> new ConteudoNotificacao("SUCESSO", "E-mail confirmado",
                    "O e-mail de acesso à oficina foi confirmado.", "NORMAL");
            case "TESTE_INICIADO" -> new ConteudoNotificacao("SUCESSO", "Teste gratuito iniciado",
                    "Seu período de teste está ativo. Consulte a data de término na tela de assinatura.", "NORMAL");
            case "TESTE_PROXIMO_VENCIMENTO" -> new ConteudoNotificacao("LEMBRETE", "Teste próximo do vencimento",
                    "O período de teste termina em até três dias. Consulte as opções de assinatura.", "ALTA");
            case "TESTE_ENCERRADO" -> new ConteudoNotificacao("ALERTA", "Teste encerrado",
                    "O período de teste terminou. Consulte as opções para continuar usando o sistema.", "ALTA");
            case "PAGAMENTO_CONFIRMADO" -> new ConteudoNotificacao("SUCESSO", "Pagamento confirmado",
                    "O pagamento da assinatura foi confirmado.", "NORMAL");
            case "PAGAMENTO_RECUSADO" -> new ConteudoNotificacao("ALERTA", "Pagamento não confirmado",
                    "Não foi possível confirmar o pagamento. Atualize a forma de pagamento no portal de cobrança.", "ALTA");
            case "ASSINATURA_CANCELADA" -> new ConteudoNotificacao("ALERTA", "Assinatura cancelada",
                    "A assinatura foi cancelada. Consulte a data final de acesso na tela de assinatura.", "ALTA");
            case "ASSINATURA_REATIVADA" -> new ConteudoNotificacao("SUCESSO", "Assinatura reativada",
                    "A assinatura foi reativada.", "NORMAL");
            case "PLANO_ALTERADO" -> new ConteudoNotificacao("INFO", "Plano alterado",
                    "A alteração de plano foi registrada. Consulte os detalhes na tela de assinatura.", "NORMAL");
            default -> new ConteudoNotificacao("INFO", "Atualização da assinatura",
                    "Há uma atualização no ciclo da assinatura da oficina.", "NORMAL");
        };
    }

    private record NotificacaoPendente(Long id, Long empresaId, Long usuarioId, String evento, String referencia) {}
    private record ConteudoNotificacao(String tipo, String titulo, String mensagem, String prioridade) {}
}
